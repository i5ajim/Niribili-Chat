// Niribili True End-to-End Encryption (ECDH P-256 + AES-GCM 256-bit)

export function initNiribiliCrypto(deps) {
  const {
    db,
    state
  } = deps;

    /* =========================================================================
       TRUE END-TO-END ENCRYPTION (ECDH P-256 + AES-GCM 256-bit)
       Private keys NEVER leave this device. Firebase inbox only sees ciphertext.
       ========================================================================= */
    const E2EE_META_KEY = "niribili_e2ee_keypair_v1";
    const e2eePeerKeyCache = new Map();
    const e2eeDerivedKeyCache = new Map();
    let myE2eeKeyPairPromise = null;

    function resetE2eeMemoryCaches() {
      myE2eeKeyPairPromise = null;
      e2eePeerKeyCache.clear();
      e2eeDerivedKeyCache.clear();
    }

    function abToB64(buf) {
      const bytes = new Uint8Array(buf);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    function b64ToAb(b64) {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    }

    async function getOrCreateMyE2eeKeyPair() {
      if (!window.crypto || !window.crypto.subtle) return null;
      if (myE2eeKeyPairPromise) return myE2eeKeyPairPromise;
      myE2eeKeyPairPromise = (async () => {
        try {
          const saved = await db.meta.get(E2EE_META_KEY);
          if (saved && saved.value && saved.value.pubJwk && saved.value.privJwk) {
            const publicKey = await crypto.subtle.importKey(
              "jwk", saved.value.pubJwk, { name: "ECDH", namedCurve: "P-256" }, true, []
            );
            const privateKey = await crypto.subtle.importKey(
              "jwk", saved.value.privJwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]
            );
            return { publicKey, privateKey, pubJwk: saved.value.pubJwk };
          }
          const pair = await crypto.subtle.generateKey(
            { name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]
          );
          const pubJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
          const privJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
          await db.meta.put({ key: E2EE_META_KEY, value: { pubJwk, privJwk, createdAt: Date.now() } });
          return { publicKey: pair.publicKey, privateKey: pair.privateKey, pubJwk };
        } catch (err) {
          console.warn("E2EE key setup failed:", err);
          myE2eeKeyPairPromise = null;
          return null;
        }
      })();
      return myE2eeKeyPairPromise;
    }

    async function publishMyE2eePublicKey() {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) return;
      try {
        const pair = await getOrCreateMyE2eeKeyPair();
        if (!pair || !pair.pubJwk) return;
        const { rtdb, ref, update } = state.firebase;
        await update(ref(rtdb, `users/${state.user.uid}`), { e2eePubKey: pair.pubJwk });
      } catch {}
    }

    const PEER_KEY_LS_KEY = "nb_e2ee_peer_keys_v1";
    const peerKeyInflight = new Map();

    // Hydrate peer E2EE public keys from localStorage on boot (0ms cold-send lookup!)
    (function hydratePeerKeyCache() {
      try {
        const raw = localStorage.getItem(PEER_KEY_LS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          for (const [uid, entry] of Object.entries(parsed)) {
            if (entry && entry.jwk && entry.jwk.kty === "EC") {
              e2eePeerKeyCache.set(uid, { jwk: entry.jwk, at: Number(entry.at) || 0 });
            }
          }
        }
      } catch (_) {}
    })();

    function savePeerKeyCacheToStorage() {
      try {
        const obj = {};
        const entries = Array.from(e2eePeerKeyCache.entries()).slice(-80);
        for (const [uid, entry] of entries) {
          if (entry && entry.jwk) obj[uid] = { jwk: entry.jwk, at: entry.at };
        }
        localStorage.setItem(PEER_KEY_LS_KEY, JSON.stringify(obj));
      } catch (_) {}
    }

    async function refreshPeerE2eePubKeyFromServer(peerUid, timeoutMs = 1500) {
      if (!peerUid || state.mode !== "firebase" || !state.firebase) return null;
      if (peerKeyInflight.has(peerUid)) return peerKeyInflight.get(peerUid);

      const job = (async () => {
        try {
          const { rtdb, ref, get } = state.firebase;
          const fetchPromise = get(ref(rtdb, `users/${peerUid}/e2eePubKey`)).then((snap) => {
            if (snap.exists() && snap.val() && snap.val().kty === "EC") {
              const jwk = snap.val();
              e2eePeerKeyCache.set(peerUid, { jwk, at: Date.now() });
              savePeerKeyCacheToStorage();
              return jwk;
            }
            return null;
          }).catch(() => null);

          if (timeoutMs > 0) {
            return await Promise.race([
              fetchPromise,
              new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs))
            ]);
          }
          return await fetchPromise;
        } catch {
          return null;
        } finally {
          peerKeyInflight.delete(peerUid);
        }
      })();

      peerKeyInflight.set(peerUid, job);
      return job;
    }

    async function fetchPeerE2eePubKey(peerUid) {
      if (!peerUid || state.mode !== "firebase" || !state.firebase) return null;
      const cached = e2eePeerKeyCache.get(peerUid);
      if (cached && cached.jwk) {
        // Stale-while-revalidate: return immediately in 0ms, refresh silently if > 5 min old
        if ((Date.now() - cached.at) >= 300000) {
          refreshPeerE2eePubKeyFromServer(peerUid, 4000).catch(() => {});
        }
        return cached.jwk;
      }
      // First-ever lookup for this peer: cap wait at 1.5s so weak net never stalls sending
      return await refreshPeerE2eePubKeyFromServer(peerUid, 1500);
    }

    function prefetchPeerE2eePubKey(peerUid) {
      if (!peerUid || String(peerUid).startsWith("grp_") || peerUid === "__saved_messages__") return;
      if (state.mode !== "firebase" || !state.firebase) return;
      Promise.all([
        getOrCreateMyE2eeKeyPair(),
        fetchPeerE2eePubKey(peerUid)
      ]).then(([myPair, peerPubJwk]) => {
        if (myPair && peerPubJwk) {
          deriveE2eeAesKey(myPair.privateKey, peerPubJwk).catch(() => {});
        }
      }).catch(() => {});
    }

    async function deriveE2eeAesKey(myPrivateKey, peerPubJwk) {
      const ownerScope = (state.user && state.user.uid) ? String(state.user.uid) : "anon";
      const cacheKey = peerPubJwk && peerPubJwk.x && peerPubJwk.y ? `${ownerScope}::${peerPubJwk.x}:${peerPubJwk.y}` : "";
      if (cacheKey && e2eeDerivedKeyCache.has(cacheKey)) {
        return e2eeDerivedKeyCache.get(cacheKey);
      }
      const peerPubKey = await crypto.subtle.importKey(
        "jwk", peerPubJwk, { name: "ECDH", namedCurve: "P-256" }, false, []
      );
      const aesKey = await crypto.subtle.deriveKey(
        { name: "ECDH", public: peerPubKey },
        myPrivateKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );
      if (cacheKey) {
        if (e2eeDerivedKeyCache.size > 60) e2eeDerivedKeyCache.clear();
        e2eeDerivedKeyCache.set(cacheKey, aesKey);
      }
      return aesKey;
    }

    async function encryptForPeer(peerUid, obj) {
      try {
        const myPair = await getOrCreateMyE2eeKeyPair();
        if (!myPair) return null;
        const peerPubJwk = await fetchPeerE2eePubKey(peerUid);
        if (!peerPubJwk) return null;
        const aesKey = await deriveE2eeAesKey(myPair.privateKey, peerPubJwk);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(JSON.stringify(obj));
        const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, encoded);
        return {
          e2ee: true,
          v: 1,
          senderPub: myPair.pubJwk,
          iv: abToB64(iv),
          ct: abToB64(ct)
        };
      } catch {
        return null;
      }
    }

    async function decryptFromPeer(envelope) {
      if (!envelope || !envelope.e2ee || !envelope.senderPub || !envelope.iv || !envelope.ct) {
        return envelope;
      }
      try {
        const myPair = await getOrCreateMyE2eeKeyPair();
        if (!myPair) return envelope;
        const aesKey = await deriveE2eeAesKey(myPair.privateKey, envelope.senderPub);
        const plainBuf = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(b64ToAb(envelope.iv)) },
          aesKey,
          b64ToAb(envelope.ct)
        );
        const decoded = JSON.parse(new TextDecoder().decode(plainBuf));
        return { ...envelope, ...decoded };
      } catch {
        return envelope;
      }
    }

  return {
    E2EE_META_KEY,
    resetE2eeMemoryCaches,
    publishMyE2eePublicKey,
    fetchPeerE2eePubKey,
    prefetchPeerE2eePubKey,
    encryptForPeer,
    decryptFromPeer
  };
}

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

    async function fetchPeerE2eePubKey(peerUid) {
      if (!peerUid || state.mode !== "firebase" || !state.firebase) return null;
      const cached = e2eePeerKeyCache.get(peerUid);
      if (cached && (Date.now() - cached.at < 300000)) return cached.jwk;
      try {
        const { rtdb, ref, get } = state.firebase;
        const snap = await get(ref(rtdb, `users/${peerUid}/e2eePubKey`));
        if (snap.exists() && snap.val() && snap.val().kty === "EC") {
          const jwk = snap.val();
          e2eePeerKeyCache.set(peerUid, { jwk, at: Date.now() });
          return jwk;
        }
      } catch {}
      return null;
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
    encryptForPeer,
    decryptFromPeer
  };
}

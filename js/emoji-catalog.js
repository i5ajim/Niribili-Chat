// Niribili Chat — Complete Android / Unicode Emoji Catalog (Compact & Zero-Lag)
// Organized into the 8 standard categories + lightweight keyword index for instant search.

export const INITIAL_FREQUENT_EMOJIS = [
  "❤️", "😂", "🥰", "😍", "🔥", "👍", "🙏", "✨"
];

// Compact space-separated emoji strings keep bundle parse time near zero (~0.2ms).
const RAW_CATEGORIES = [
  {
    id: "smileys",
    label: "Smileys & People",
    raw:
      "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 " +
      "😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😶‍🌫️ 😏 😒 🙄 " +
      "😬 😮‍💨 🤥 🫨 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 " +
      "🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 " +
      "😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 " +
      "😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊 " +
      "💋 💌 💘 💝 💖 💗 💓 💞 💕 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 ❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 " +
      "💯 💢 💥 💫 💦 💨 🕳️ 💬 👁️‍🗨️ 🗨️ 🗯️ 💭 💤 " +
      "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 🫷 🫸 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 " +
      "👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 " +
      "👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦 " +
      "👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ " +
      "💂 🥷 👷 🫅 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🫃 🫄 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 " +
      "🧝 🧞 🧟 🧌 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🕴️ 👯 🧖 🧗 🤺 🏇 ⛷️ 🏂 🏌️ 🏄 🚣 🏊 ⛹️ " +
      "🏋️ 🚴 🚵 🤸 🤼 🤽 🤾 🤹 🧘 🛀 🛌 👭 👫 👬 💏 💑 🗣️ 👤 👥 🫂 👣"
  },
  {
    id: "animals",
    label: "Animals & Nature",
    raw:
      "🐵 🐒 🦍 🦧 🐶 🐕 🦮 🐕‍🦺 🐩 🐺 🦊 🦝 🐱 🐈 🐈‍⬛ 🦁 🐯 🐅 🐆 🐴 🫎 🫏 🐎 🦄 " +
      "🦓 🦌 🦬 🐮 🐂 🐃 🐄 🐷 🐖 🐗 🐽 🐏 🐑 🐐 🐪 🐫 🦙 🦒 🐘 🦣 🦏 🦛 🐭 🐁 🐀 " +
      "🐹 🐰 🐇 🐿️ 🦫 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🦨 🦘 🦡 🐾 🦃 🐔 🐓 🐣 🐤 🐥 🐦 " +
      "🐧 🕊️ 🦅 🦆 🦢 🦉 🦤 🪶 🦩 🦚 🦜 🪽 🐦‍⬛ 🪿 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦕 🦖 🐳 " +
      "🐋 🐬 🦭 🐟 🐠 🐡 🦈 🐙 🐚 🪸 🪼 🐌 🦋 🐛 🐜 🐝 🪲 🐞 🦗 🪳 🕷️ 🕸️ 🦂 🦟 " +
      "🪰 🪱 🦠 " +
      "💐 🌸 💮 🪷 🏵️ 🌹 🥀 🌺 🌻 🌼 🌷 🪻 🌱 🪴 🌲 🌳 🌴 🌵 🌾 🌿 ☘️ 🍀 🍁 🍂 " +
      "🍃 🪹 🪺 🍄 🪨 🪵 " +
      "🌍 🌎 🌏 🌐 🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🌙 🌚 🌛 🌜 ☀️ 🌝 🌞 🪐 ⭐ 🌟 🌠 🌌 " +
      "☁️ ⛅ ⛈️ 🌤️ 🌥️ 🌦️ 🌧️ 🌨️ 🌩️ 🌪️ 🌫️ 🌬️ 🌀 🌈 🌂 ☂️ ☔ ⛱️ ⚡ ❄️ ☃️ ⛄ ☄️ 🔥 💧 🌊"
  },
  {
    id: "food",
    label: "Food & Drink",
    raw:
      "🍇 🍈 🍉 🍊 🍋 🍌 🍍 🥭 🍎 🍏 🍐 🍑 🍒 🍓 🫐 🥝 🍅 🫒 🥥 🥑 🍆 🥔 🥕 🌽 " +
      "🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🥜 🫘 🌰 🫚 🫛 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 " +
      "🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 " +
      "🍙 🍚 🍛 🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🦀 🦞 🦐 🦑 🦪 🍦 🍧 🍨 🍩 " +
      "🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭 🍮 🍯 🍼 🥛 ☕ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 " +
      "🫗 🥤 🧋 🧃 🧉 🧊 🥢 🍽️ 🍴 🥄 🔪 🫙 🏺"
  },
  {
    id: "activity",
    label: "Activity",
    raw:
      "⚽ ⚾ 🥎 🏀 🏐 🏈 🏉 🎾 🥏 🎳 🏏 🏑 🏒 🥍 🏓 🏸 🥊 🥋 🥅 ⛳ ⛸️ 🎣 🤿 🎽 " +
      "🎿 🛷 🥌 🎯 🪀 🪁 🔫 🎱 🔮 🪄 🎮 🕹️ 🎰 🎲 🧩 🧸 🪅 🪩 🪆 ♠️ ♥️ ♦️ ♣️ ♟️ " +
      "🃏 🀄 🎴 🎭 🖼️ 🎨 🧵 🪡 🧶 🪢 " +
      "🎃 🎄 🎆 🎇 🧨 ✨ 🎈 🎉 🎊 🎋 🎍 🎎 🎏 🎐 🎑 🧧 🎀 🎁 🎗️ 🎟️ 🎫 🎖️ 🏆 🏅 " +
      "🥇 🥈 🥉 🎪 🤹 🎤 🎧 🎼 🎹 🥁 🪘 🎷 🎺 🪗 🎸 🪕 🎻 🪈 🎬 🏹"
  },
  {
    id: "travel",
    label: "Travel & Places",
    raw:
      "🗺️ 🧭 🏔️ ⛰️ 🌋 🗻 🏕️ 🏖️ 🏜️ 🏝️ 🏞️ 🏟️ 🏛️ 🏗️ 🧱 🛖 🏘️ 🏚️ 🏠 🏡 🏢 🏣 🏤 🏥 " +
      "🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏯 🏰 💒 🗼 🗽 ⛪ 🕌 🛕 🕍 ⛩️ 🕋 ⛲ ⛺ 🌁 🌃 🏙️ 🌄 " +
      "🌅 🌆 🌇 🌉 ♨️ 🎠 🛝 🎡 🎢 💈 🎪 " +
      "🚂 🚃 🚄 🚅 🚆 🚇 🚈 🚉 🚊 🚝 🚞 🚋 🚌 🚍 🚎 🚐 🚑 🚒 🚓 🚔 🚕 🚖 🚗 🚘 " +
      "🚙 🛻 🚚 🚛 🚜 🏎️ 🏍️ 🛵 🦽 🦼 🛺 🚲 🛴 🛹 🛼 🚏 🛣️ 🛤️ 🛢️ ⛽ 🛞 🚨 🚥 🚦 " +
      "🛑 🚧 ⚓ 🛟 ⛵ 🛶 🚤 🛳️ ⛴️ 🛥️ 🚢 ✈️ 🛩️ 🛫 🛬 🪂 💺 🚁 🚟 🚠 🚡 🛰️ 🚀 🛸 " +
      "🛎️ 🧳 ⌛ ⏳ ⌚ ⏰ ⏱️ ⏲️ 🕰️ 🕛 🕧 🕐 🕜 🕑 🕝 🕒 🕞 🕓 🕟 🕔 🕠 🕕 🕡 🕖 🕢 🕗 🕣 🕘 🕤 🕙 🕥 🕚 🕦"
  },
  {
    id: "objects",
    label: "Objects",
    raw:
      "👓 🕶️ 🥽 🥼 🦺 👔 👕 👖 🧣 🧤 🧥 🧦 👗 👘 🥻 🩱 🩲 🩳 👙 👚 🪭 👛 👜 👝 🛍️ " +
      "🎒 🩴 👞 👟 🥾 🥿 👠 👡 🩰 👢 🪮 👑 👒 🎩 🎓 🧢 🪖 ⛑️ 📿 💄 💍 💎 " +
      "🔇 🔈 🔉 🔊 📢 📣 📯 🔔 🔕 🎙️ 🎚️ 🎛️ 📱 📲 ☎️ 📞 📟 📠 🔋 🪫 🔌 💻 🖥️ 🖨️ " +
      "⌨️ 🖱️ 🖲️ 💽 💾 💿 📀 🧮 🎥 🎞️ 📽️ 📺 📷 📸 📹 📼 🔍 🔎 🕯️ 💡 🔦 🏮 🪔 " +
      "📔 📕 📖 📗 📘 📙 📚 📓 📒 📃 📜 📄 📰 🗞️ 📑 🔖 🏷️ 💰 🪙 💴 💵 💶 💷 💸 " +
      "💳 🧾 💹 ✉️ 📧 📨 📩 📤 📥 📦 📫 📪 📬 📭 📮 🗳️ ✏️ ✒️ 🖋️ 🖊️ 🖌️ 🖍️ 📝 " +
      "💼 📁 📂 🗂️ 📅 📆 🗒️ 🗓️ 📇 📈 📉 📊 📋 📌 📍 📎 🖇️ 📏 📐 ✂️ 🗃️ 🗄️ 🗑️ " +
      "🔒 🔓 🔏 🔐 🔑 🗝️ 🔨 🪓 ⛏️ ⚒️ 🛠️ 🗡️ ⚔️ 💣 🪃 🛡️ 🪚 🔧 🪛 🔩 ⚙️ 🗜️ ⚖️ 🦯 " +
      "🔗 ⛓️ 🪝 🧰 🧲 🪜 ⚗️ 🧪 🧫 🧬 🔬 🔭 📡 💉 🩸 💊 🩹 🩼 🩺 🩻 🚪 🛗 🪞 🪟 🛏️ " +
      "🛋️ 🪑 🚽 🪠 🚿 🛁 🪤 🪒 🧴 🧷 🧹 🧺 🧻 🪣 🧼 🫧 🪥 🧽 🧯 🛒 🚬 ⚰️ 🪦 ⚱️ 🧿 🪬 🗿 🪧 🪪"
  },
  {
    id: "symbols",
    label: "Symbols",
    raw:
      "🏧 🚮 🚰 ♿ 🚹 🚺 🚻 🚼 🚾 🛂 🛃 🛄 🛅 ⚠️ 🚸 ⛔ 🚫 🚳 🚭 🚯 🚱 🚷 📵 🔞 ☢️ " +
      "☣️ ⬆️ ↗️ ➡️ ↘️ ⬇️ ↙️ ⬅️ ↖️ ↕️ ↔️ ↩️ ↪️ ⤴️ ⤵️ 🔃 🔄 🔙 🔚 🔛 🔜 🔝 🛐 ⚛️ 🕉️ " +
      "✡️ ☸️ ☯️ ✝️ ☦️ ☪️ ☮️ 🕎 🔯 🪯 ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ ⛎ " +
      "🔀 🔁 🔂 ▶️ ⏩ ⏭️ ⏯️ ◀️ ⏪ ⏮️ 🔼 ⏫ 🔽 ⏬ ⏸️ ⏹️ ⏺️ ⏏️ 🎦 🔅 🔆 📶 🛜 📳 📴 " +
      "♀️ ♂️ ⚧️ ✖️ ➕ ➖ ➗ 🟰 ♾️ ‼️ ⁉️ ❓ ❔ ❕ ❗ 〰️ 💱 💲 ⚕️ ♻️ ⚜️ 🔱 📛 🔰 ⭕ ✅ " +
      "☑️ ✔️ ❌ ❎ ➰ ➿ 〽️ ✳️ ✴️ ❇️ ©️ ®️ ™️ #️⃣ *️⃣ 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 " +
      "🔠 🔡 🔢 🔣 🔤 🅰️ 🆎 🅱️ 🆑 🆒 🆓 ℹ️ 🆔 Ⓜ️ 🆕 🆖 🅾️ 🆗 🅿️ 🆘 🆙 🆚 🈁 🈂️ 🈷️ 🈶 " +
      "🈯 🉐 🈹 🈚 禁 🉑 申し 🈴 🈳 ㊗️ ㊙️ 🈺 🈵 " +
      "🔴 🟠 🟡 🟢 🔵 🟣 🟤 ⚫ ⚪ 🟥 🟧 🟨 🟩 🟦 🟪 🟫 ⬛ ⬜ ◼️ ◻️ ◾ ◽ ▪️ ▫️ " +
      "🔶 🔷 🔸 🔹 🔺 🔻 💠 🔘 🔳 🔲"
  },
  {
    id: "flags",
    label: "Flags",
    raw:
      "🇧🇩 🇮🇳 🇵🇰 🇺🇸 🇬🇧 🇨🇦 🇦🇺 🇸🇦 🇦🇪 🇶🇦 🇰🇼 🇴🇲 🇧🇭 🇹🇷 🇲🇾 🇸🇬 🇮🇩 🇯🇵 🇰🇷 🇨🇳 🇩🇪 🇫🇷 🇮🇹 🇪🇸 " +
      "🇵🇹 🇳🇱 🇧🇪 🇨🇭 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇵🇱 🇦🇹 🇮🇪 🇬🇷 🇷🇺 🇺🇦 🇧🇷 🇦🇷 🇲🇽 🇨🇴 🇨🇱 🇵🇪 🇿🇦 🇪🇬 🇳🇬 🇲🇦 " +
      "🇰🇪 🇵🇸 🇱🇧 🇯🇴 🇮🇶 🇮🇷 🇦🇫 🇳🇵 🇱🇰 🇧🇹 🇲🇻 🇲🇲 🇹🇭 🇻🇳 🇵🇭 🇳🇿 🇭🇰 🇹🇼 🇮🇱 🇨🇿 🇭🇺 🇷🇴 🇧🇬 🇭🇷 " +
      "🇷🇸 🇸🇰 🇸🇮 🇪🇪 🇱🇻 🇱🇹 🇮🇸 🇱🇺 🇲🇹 🇨🇾 🇬🇪 🇦🇲 🇦🇿 🇰🇿 🇺🇿 🇹🇲 🇰🇬 🇹🇯 🇲🇳 🇰🇭 🇱🇦 🇧🇳 🇹🇱 " +
      "🇨🇺 🇯🇲 🇭🇹 🇩🇴 🇵🇷 🇵🇦 🇨🇷 🇬🇹 🇭🇳 🇸🇻 🇳🇮 🇻🇪 🇪🇨 🇧🇴 🇵🇾 🇺🇾 🇩🇿 🇹🇳 🇱🇾 🇸🇩 🇪🇹 🇬🇭 🇸🇳 🇨🇲 " +
      "🇨🇮 🇺🇬 🇹🇿 🇿🇼 🇿🇲 🇦🇴 🇲🇿 🇲🇬 🇲🇺 🇫🇯 " +
      "🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️"
  }
];

// Clean up any accidental non-emoji ASCII tokens
const _VALID_EMOJI_RE = /(\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)/u;

export const EMOJI_CATEGORIES = RAW_CATEGORIES.map((cat) => ({
  id: cat.id,
  label: cat.label,
  emojis: cat.raw
    .split(/\s+/)
    .filter((tok) => tok && _VALID_EMOJI_RE.test(tok))
}));

// WhatsApp-style crisp monochrome vector icons for the bottom category dock
export const CATEGORY_DOCK_ICONS = {
  recent: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
  smileys: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.2c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3"/><circle cx="9.2" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="10" r="1" fill="currentColor" stroke="none"/></svg>`,
  animals: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="9.5" r="1.8"/><circle cx="16.5" cy="9.5" r="1.8"/><circle cx="10.5" cy="6.2" r="1.7"/><circle cx="13.5" cy="6.2" r="1.7"/><path d="M12 11.2c-3 0-5.4 2.4-5.4 4.8 0 1.6 1.2 2.8 2.8 2.8 1 0 1.8-.4 2.6-.4s1.6.4 2.6.4c1.6 0 2.8-1.2 2.8-2.8 0-2.4-2.4-4.8-5.4-4.8z"/></svg>`,
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1.5a3 3 0 0 1 0 6H17"/><path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8z"/><line x1="6" y1="21" x2="16" y2="21"/></svg>`,
  activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="12 8.2 15.6 10.8 14.2 15 9.8 15 8.4 10.8"/><line x1="12" y1="3" x2="12" y2="8.2"/><line x1="20.6" y1="9.2" x2="15.6" y2="10.8"/><line x1="17.3" y1="19.3" x2="14.2" y2="15"/><line x1="6.7" y1="19.3" x2="9.8" y2="15"/><line x1="3.4" y1="9.2" x2="8.4" y2="10.8"/></svg>`,
  travel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11"/><rect x="3" y="11" width="18" height="6" rx="2"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/></svg>`,
  objects: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 2a7 7 0 0 0-4.2 12.6c.7.6 1.2 1.4 1.2 2.4h6c0-1 .5-1.8 1.2-2.4A7 7 0 0 0 12 2z"/></svg>`,
  symbols: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="9" x2="19" y2="9"/><line x1="5" y1="15" x2="19" y2="15"/><line x1="10" y1="4" x2="8" y2="20"/><line x1="16" y1="4" x2="14" y2="20"/></svg>`,
  flags: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4v17"/><path d="M5 4h11l-2.2 4.5L16 13H5"/></svg>`
};

// Lightweight keyword search index for popular reactions & everyday search terms
const KEYWORD_GROUPS = [
  ["love heart romantic valo bhalobasha kiss", "❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 😍 🥰 😘 🫶 💋 💌 🌹 💐 💑 💏"],
  ["laugh haha lol funny happy smile joy", "😂 🤣 😀 😃 😄 😁 😆 😅 😊 🙂 😇 😉 😌 🥳 🤩 😋 😜 🤪 😸 😹"],
  ["cry sad tear sorry hurt miss", "😢 😭 🥺 🥹 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 😥 😰 💔 😿 🥀"],
  ["angry mad rage furious hate", "😡 😠 🤬 😤 👿 😈 💢 😾"],
  ["wow shock surprise omg mindblown", "😮 😯 😲 😳 🤯 😱 😨 😧 😦 👀"],
  ["cool swag sunglasses boss fire lit hot", "😎 🤓 🧐 🤠 🔥 ⚡ 💥 💯 ✨ ⭐ 🌟 👑 💎 🚀"],
  ["like thumbs ok yes agree clap hands", "👍 👎 👌 🤌 👏 🙌 🫶 🤝 🙏 ✌️ 🤞 🤟 🤘 🤙 💪 🫡 ✅ ✔️"],
  ["party celebrate birthday congrats win trophy", "🎉 🎊 🥳 🎈 🎁 🎂 🍰 🏆 🥇 🥈 🥉 👑 ✨ 🎆 🎇 🥂 🍾"],
  ["sleep tired yawn sick dizzy", "😴 😪 🤤 🥱 🤒 🤕 🤢 🤮 🤧 😷 😵 😵‍💫 🥴 🥵 🥶 💤"],
  ["think hmm suspect shy blush", "🤔 🤨 🧐 😏 🙄 😬 🤫 🤭 🫢 🫣 🤗 🫠 😶 😐 😑"],
  ["ghost skull devil alien robot poop clown", "👻 💀 ☠️ 😈 👿 👽 👾 🤖 💩 🤡 👹 👺"],
  ["flower rose nature sun moon star rain snow", "🌸 🌹 🥀 🌺 🌻 🌼 🌷 🪷 💐 🍀 🍁 ☀️ 🌙 ⭐ 🌟 🌈 ⛈️ ❄️ 🌊 🔥"],
  ["food eat coffee tea pizza burger cake fruit", "☕ 🧋 🍵 🍕 🍔 🍟 🌭 🌮 🍜 🍣 🍩 🍪 🎂 🍰 🍫 🍦 🍓 🥭 🍉 🍎 🥑 🍿 🌶️ 🍗 🍖 🍛 🍚"],
  ["animal cat dog bear panda butterfly lion", "🐱 🐈 🐶 🐕 🦁 🐯 🐻 🐼 🐨 🦊 🐰 🦋 🐝 🦄 🐸 🐧 🦅 🐬 🐳 🐙 🐾 🙈 🙉 🙊"],
  ["sport football cricket game music art", "⚽ 🏏 🏀 🏈 ⚾ 🎾 🏐 🏸 🥊 🎮 🕹️ 🎯 🎲 ♟️ 🎵 🎶 🎧 🎤 🎸 🎹 🎬 🎨"],
  ["car plane travel home money phone laptop", "🚗 🚕 🚌 🚆 ✈️ 🚀 🛸 🏠 🕌 🏥 🏫 💰 💵 💳 📱 💻 📸 🔑 🔒 💡 🎁 👑 💎 💍"],
  ["bangladesh bd india pakistan usa uk saudi flag", "🇧🇩 🇮🇳 🇵🇰 🇺🇸 🇬🇧 🇨🇦 🇦🇺 🇸🇦 🇦🇪 🇶🇦 🇹🇷 🇲🇾 🇸🇬 🇯🇵 🇰🇷 🇩🇪 🇫🇷 🇵🇸 🇧🇷 🇦🇷 🏁 🚩"]
];

export function searchEmojiCatalog(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const results = [];
  const seen = new Set();
  const add = (em) => {
    if (!seen.has(em)) {
      seen.add(em);
      results.push(em);
    }
  };

  // Match keyword groups
  for (const [keywords, emojisStr] of KEYWORD_GROUPS) {
    if (keywords.includes(q)) {
      for (const em of emojisStr.split(/\s+/)) {
        if (em) add(em);
      }
    }
  }

  // Match category labels (e.g. "animals", "food", "flags", "activity")
  for (const cat of EMOJI_CATEGORIES) {
    if (cat.label.toLowerCase().includes(q) || cat.id.includes(q)) {
      for (const em of cat.emojis) add(em);
    }
  }

  // If user pasted/typed an actual emoji directly, return it right away
  if (_VALID_EMOJI_RE.test(q)) {
    add(query.trim());
  }

  return results;
}

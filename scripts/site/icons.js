/** Minimal stroke icon set (24x24, currentColor). Decorative: rendered with aria-hidden. */
const paths = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/><path d="M8.5 11h5M11 8.5v5" opacity=".55"/>',
  gauge: '<path d="M4.5 16a8 8 0 1 1 15 0"/><path d="m12 13 3.5-4"/><circle cx="12" cy="13.2" r="1.3"/><path d="M7 16h10" opacity=".55"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  pen: '<path d="M4 20h4.5L19 9.5 14.5 5 4 15.5V20Z"/><path d="m13 6.5 4.5 4.5"/><path d="M12 20h8" opacity=".55"/>',
  chat: '<path d="M20 12a7.5 7.5 0 0 1-11 6.6L4.5 20l1.4-4.2A7.5 7.5 0 1 1 20 12Z"/><path d="M9 11h6M9 14h4" opacity=".55"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
  layout: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9h17"/><path d="M9 9v10.5" opacity=".55"/><circle cx="6.3" cy="6.8" r=".6"/>',
  diamond: '<path d="M6 4h12l3 5-9 11L3 9l3-5Z"/><path d="M3 9h18M9 4l3 16 3-16" opacity=".55"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5" opacity=".55"/><circle cx="12" cy="12" r="1.2"/><path d="m15 9 5-5M17 4h3v3"/>',
  cursor: '<path d="m5 4 13 6.5-5.5 1.8L10.7 18 5 4Z"/><path d="m13 13 5 5" opacity=".55"/>',
  handshake: '<path d="m3 11 4-4 3 1 3-2 4 1 4 4"/><path d="m21 11-6.5 6.5a1.6 1.6 0 0 1-2.3 0L7.5 12.8"/><path d="m3 11 5.5 5.5" opacity=".55"/><path d="m10 8 3.5 3.5" opacity=".55"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6" /><path d="m7 9 4-3 3 2 5-4" opacity=".55"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5S14.5 17.9 12 20.5C9.5 17.9 8.4 15.1 8.4 12S9.5 6.1 12 3.5Z"/>',
  layers: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5 12 4Z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5" opacity=".7"/><path d="m3.5 16 8.5 4.5 8.5-4.5" opacity=".45"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.4-3 8-7 9-4-1-7-4.6-7-9V6l7-2.5Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M6.3 17.7l2.4-2.4M15.3 8.7l2.4-2.4" opacity=".55"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2.5 19h19"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/>',
  briefcase: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3.5 12.5h17" opacity=".55"/><path d="M11 12.5h2"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.9-3.3 3.2-5 6-5s5.1 1.7 6 5"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.8c1.7.6 2.9 2.1 3.5 4.7" opacity=".55"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="m9 13.8-1.5 6.7L12 18l4.5 2.5-1.5-6.7"/><path d="m12 6.6.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2.8-1.6Z" opacity=".55"/>',
  upload: '<path d="M12 15V4.5"/><path d="m7.5 9 4.5-4.5L16.5 9"/><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  file: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8l-4.5-4.5Z"/><path d="M14 3.5V8h4.5"/><path d="M9 13h6M9 16.5h4" opacity=".55"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17.5 5-4.5 4 3.5 2.5-2 4.5 3.5"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.3"/>',
  lang: '<path d="M4 6h9M8.5 4v2c0 4-2.2 7-5 8.5"/><path d="M6 10c1.5 2.3 3.6 3.8 6 4.5"/><path d="m13 20 4-9 4 9M14.4 17h5.2"/>'
};

function icon(name, cls = 'icon') {
  const p = paths[name];
  if (!p) throw new Error(`Unknown icon ${name}`);
  return `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
}

const whatsapp = (cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.04 2.5a9.42 9.42 0 0 0-8.1 14.24L2.5 21.5l4.9-1.4a9.42 9.42 0 1 0 4.64-17.6Zm0 17.2a7.8 7.8 0 0 1-3.98-1.09l-.29-.17-2.9.83.85-2.82-.19-.3a7.8 7.8 0 1 1 6.51 3.55Zm4.28-5.84c-.23-.12-1.38-.68-1.6-.76-.21-.08-.37-.12-.53.12-.15.23-.6.76-.74.92-.14.15-.27.17-.5.06-.24-.12-.99-.37-1.88-1.17-.7-.62-1.17-1.38-1.3-1.62-.14-.23-.02-.36.1-.47.1-.1.24-.27.35-.4.12-.14.16-.24.24-.39.08-.16.04-.3-.02-.41-.06-.12-.53-1.27-.72-1.74-.19-.46-.38-.4-.53-.4h-.45a.87.87 0 0 0-.63.29c-.21.23-.82.8-.82 1.96 0 1.15.84 2.27.96 2.43.12.15 1.65 2.52 4 3.53.56.24 1 .39 1.34.5.56.18 1.07.15 1.48.1.45-.07 1.38-.57 1.57-1.11.2-.55.2-1.02.14-1.12-.06-.1-.21-.16-.45-.28Z"/></svg>`;

module.exports = { icon, whatsapp };

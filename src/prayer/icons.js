const PRAYER_CARD_ICONS={
 Fajr:'<path d="M19.3 14.7A8.3 8.3 0 0 1 9.3 4.7a8.3 8.3 0 1 0 10 10Z"/><path d="m17 3 .6 1.4 1.4.6-1.4.6L17 7l-.6-1.4L15 5l1.4-.6Z"/>',
 Sunrise:'<path d="M3 20h18M7 16h10M8 16a4 4 0 0 1 8 0M12 3v5m-6.5 2-2-2m15 2 2-2"/><path d="m9 7 3-3 3 3"/>',
 Dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/>',
 Asr:'<circle cx="14" cy="9" r="4"/><path d="M14 2v1m0 12v1M7 9h1m12 0h1M9 4l1 1m8 8 1 1m0-10-1 1M9 14l-1 1M3 20h18M7 17l-3 3"/>',
 Maghrib:'<path d="M3 20h18M7 16h10M8 16a4 4 0 0 1 8 0M12 3v7m-3-3 3 3 3-3M5 10 3 8m16 2 2-2"/>',
 Isha:'<path d="M20 15.5A9 9 0 0 1 8.5 4a9 9 0 1 0 11.5 11.5Z"/><path d="m17 3 .6 1.5L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.5ZM20 9l.4 1.1L21.5 10.5l-1.1.4L20 12l-.4-1.1-1.1-.4 1.1-.4Z"/>'
};
function prayerCardIcon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(PRAYER_CARD_ICONS[key]||'')+'</svg>'}

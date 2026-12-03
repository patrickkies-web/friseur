// Alles, was einen Salon vom nächsten unterscheidet, steht hier und in css/theme.css.
// Kategorien, Leistungen und Preise sind nur die Startwerte: Im Bereich „Angebot" ändert sie der Salon selbst.

export const CONFIG = {
  salon: {
    name: 'Salon Fjell',
    short: 'Fjell',
    claim: 'Friseur und Barber',
    street: 'Lindenstraße 12',
    city: '12345 Musterstadt',
    phone: '01234 567890',
    email: 'hallo@salon-fjell.example',
  },

  // Texte der Willkommensseite (index.html). Fotos liegen in fotos/, was wohin gehört, steht in fotos/LIESMICH.md.
  site: {
    lead: 'Friseur und Barber in der Lindenstraße. Such dir Zeit und Person aus, um den Rest kümmern wir uns.',
    about: 'Bei uns sitzt du nicht am Fließband. Wir nehmen uns Zeit für die Beratung, sagen ehrlich, was zu deinem Haar passt, und arbeiten so, dass der Schnitt auch nach drei Wochen noch sitzt.',
    loyalty: 'Jeder Besuch bringt einen Stempel, der zehnte Haarschnitt geht aufs Haus. Du musst nichts vorzeigen: Die Stempel kommen von selbst, sobald du da warst.',
    // Link für die Wegbeschreibung. Leer lassen, dann wird aus der Adresse ein Google-Maps-Link gebaut.
    maps: '',
    // Hinweis unten auf der Seite. Für einen echten Salon leeren.
    demo: 'Beispielsalon zum Ausprobieren. Buchungen bleiben nur auf deinem Gerät.',
  },

  // Öffnungszeiten je Wochentag, Montag zuerst. null heißt geschlossen. Angaben in Minuten ab Mitternacht.
  hours: [[540, 1140], [540, 1140], [540, 1140], [540, 1140], [540, 1140], [540, 900], null],

  // Zeitfenster, das die Zentrale im Stundenraster zeigt
  planStart: 7 * 60,
  planEnd: 21 * 60,

  // Abstand der buchbaren Startzeiten für Kunden
  slotStep: 30,

  // Stempelkarte: nach so vielen bestätigten Besuchen gibt es einen Gutschein
  loyalty: { target: 10, reward: 'ein Haarschnitt' },

  // Team zum Start. Die Zentrale ändert es später in der App. week: Schicht je Wochentag (Montag zuerst), null heißt frei.
  // Für die Fotos auf der Willkommensseite heißt jede Datei team-<vorname>.jpg, siehe fotos/LIESMICH.md.
  team: [
    { name: 'Mira', role: 'Friseurmeisterin', pin: '1111', week: [null, 'Ganztag', 'Ganztag', 'Ganztag', 'Ganztag', 'Samstag', null] },
    { name: 'Jonas', role: 'Barber', pin: '2222', week: ['Spät', 'Spät', 'Spät', 'Spät', 'Spät', 'Samstag', null] },
    { name: 'Leyla', role: 'Coloristin', pin: '3333', week: ['Früh', 'Spät', 'Früh', 'Spät', 'Früh', null, null] },
    { name: 'Tom', role: 'Auszubildender', pin: '4444', week: ['Früh', 'Früh', 'Früh', 'Früh', null, 'Samstag', null] },
  ],

  // Schichtvorlagen in Minuten ab Mitternacht
  shifts: [
    { name: 'Früh', start: 540, end: 840 },
    { name: 'Spät', start: 780, end: 1140 },
    { name: 'Ganztag', start: 540, end: 1080 },
    { name: 'Samstag', start: 540, end: 900 },
  ],

  // Leistung für die Schnellbuchung auf der Startseite
  quickService: 'herren',

  // Farben für Mitarbeitende. Reihenfolge ist auf Unterscheidbarkeit bei Farbsehschwäche geprüft.
  staffColors: ['#257de0', '#f47230', '#00b894', '#f2a600', '#008a17', '#6a4ce2'],

  categories: [
    { id: 'herren', name: 'Herren', desc: 'Klassisch, modern oder ganz kurz' },
    { id: 'bart', name: 'Bart', desc: 'Form und Pflege' },
    { id: 'damen', name: 'Damen', desc: 'Schnitt und Styling' },
    { id: 'farbe', name: 'Farbe', desc: 'Vom Ansatz bis zur Aufhellung' },
    { id: 'kinder', name: 'Kinder', desc: 'Bis zwölf Jahre' },
  ],

  // reward: mit einem Gutschein der Stempelkarte bezahlbar. top: auf der Startseite zeigen.
  services: [
    { id: 'herren', cat: 'herren', name: 'Herrenschnitt', desc: 'Waschen, schneiden, stylen', dur: 30, price: 32, reward: true, top: true },
    { id: 'maschine', cat: 'herren', name: 'Maschinenschnitt', desc: 'Eine Länge mit sauberen Konturen', dur: 15, price: 18, reward: true },
    { id: 'fade', cat: 'herren', name: 'Fade', desc: 'Weicher Übergang von null auf Länge', dur: 45, price: 38, reward: true },
    { id: 'bart', cat: 'bart', name: 'Bart trimmen', desc: 'Form, Konturen und Pflegeöl', dur: 15, price: 14 },
    { id: 'kombi', cat: 'bart', name: 'Schnitt und Bart', desc: 'Herrenschnitt mit Bartpflege', dur: 45, price: 42, reward: true, top: true },
    { id: 'wsf', cat: 'damen', name: 'Waschen, Schneiden, Föhnen', desc: 'Beratung, Schnitt und Föhnfrisur', dur: 60, price: 58, reward: true, top: true },
    { id: 'spitzen', cat: 'damen', name: 'Spitzen schneiden', desc: 'Trockenschnitt bis zwei Zentimeter', dur: 30, price: 29, reward: true },
    { id: 'foehnen', cat: 'damen', name: 'Waschen und Föhnen', desc: 'Für den Abend oder einfach so', dur: 30, price: 30 },
    { id: 'ansatz', cat: 'farbe', name: 'Ansatzfarbe', desc: 'Nachgewachsenen Ansatz angleichen', dur: 75, price: 59 },
    { id: 'toenung', cat: 'farbe', name: 'Tönung', desc: 'Glanz und Auffrischung ohne Ammoniak', dur: 45, price: 39 },
    { id: 'balayage', cat: 'farbe', name: 'Balayage', desc: 'Freihand gesetzte Aufhellung mit Pflege', dur: 150, price: 149 },
    { id: 'kinder', cat: 'kinder', name: 'Kinderschnitt', desc: 'Mit Geduld und Hocker', dur: 30, price: 18, reward: true },
  ],
};

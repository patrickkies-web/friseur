# Fotos für die Willkommensseite

Leg die Fotos mit genau diesen Dateinamen in diesen Ordner (`fotos/`). Sobald eine Datei da ist, erscheint sie auf der Seite. Solange sie fehlt, zeigt die Seite an der Stelle einen gestrichelten Rahmen mit Dateinamen und einer kurzen Beschreibung.

## Die Fotos

| Datei | Wo auf der Seite | Was drauf sein soll | Format |
| --- | --- | --- | --- |
| `hero.jpg` | ganz oben, neben dem Namen | Der Salon von innen, aus Sicht der Kundschaft: Stuhl, Spiegel, Licht. Aufgeräumt, gern mit Tageslicht. | quer, 3:2, mind. 1600 px breit |
| `handwerk.jpg` | „Bei uns" | Hände bei der Arbeit, Schere und Kamm im Haar, nah dran. Gesicht der Kundschaft nicht nötig. | hoch, 4:5, mind. 1000 px breit |
| `team-mira.jpg` | „Wer dich bedient" | Porträt von Mira, Schulterhöhe, ruhiger Hintergrund, freundlich. | quadratisch, mind. 800 px |
| `team-jonas.jpg` | „Wer dich bedient" | Porträt von Jonas, wie oben. | quadratisch, mind. 800 px |
| `team-leyla.jpg` | „Wer dich bedient" | Porträt von Leyla, wie oben. | quadratisch, mind. 800 px |
| `team-tom.jpg` | „Wer dich bedient" | Porträt von Tom, wie oben. | quadratisch, mind. 800 px |
| `arbeit-1.jpg` | „Einblicke" | Ein fertiger Herrenschnitt oder Fade, von der Seite. | quadratisch, mind. 1000 px |
| `arbeit-2.jpg` | „Einblicke" | Farbe oder Balayage im Tageslicht, von hinten. | quadratisch, mind. 1000 px |
| `arbeit-3.jpg` | „Einblicke" | Bart trimmen, Nahaufnahme mit Messer oder Maschine. | quadratisch, mind. 1000 px |
| `arbeit-4.jpg` | „Einblicke" | Ein Arbeitsplatz von oben: Scheren, Kämme, Bürsten. | quadratisch, mind. 1000 px |
| `aussen.jpg` | „So findest du uns" | Die Ladenfront von der Straße mit Schild, damit man euch wiedererkennt. | quer, 3:2, mind. 1600 px breit |

Die Team-Fotos heißen immer `team-` plus Vorname in Kleinbuchstaben, Umlaute ausgeschrieben (Jörg wird `team-joerg.jpg`). Kommt jemand Neues ins Team, legt die Zentrale die Person an, und hier kommt einfach das passende Foto dazu.

## Gut zu wissen

- **Einverständnis:** Fotos von Kundinnen, Kunden und vom Team nur mit schriftlicher Einwilligung der abgebildeten Personen verwenden.
- **Dateigröße:** Bitte vor dem Hochladen verkleinern, ideal sind 200 bis 500 KB pro Foto. Große Dateien machen die Seite am Handy langsam. Am einfachsten geht das mit squoosh.app (läuft im Browser, nichts wird hochgeladen).
- **Format:** JPG. Andere Formate gehen nur, wenn du auch den Dateinamen in `index.html` anpasst.
- **Licht:** Tageslicht oder warmes Licht, keine harten Blitze. Lieber wenige gute Fotos als viele mittelmäßige.
- **Hochladen bei GitHub:** Im Repository den Ordner `fotos` öffnen, „Add file" und dann „Upload files" wählen, die Fotos hineinziehen und „Commit changes" drücken. Nach ein bis zwei Minuten sind sie auf der Seite.

## Texte ändern

Name, Adresse, Telefon, Öffnungszeiten und die Texte der Willkommensseite stehen in `js/config.js` (Abschnitt `salon` und `site`). Leistungen und Preise pflegt der Salon in der App unter „Angebot".

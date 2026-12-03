# Friseur-App

Gerüst für eine App, die man einmal baut und dann an viele Salons gibt: Kunden buchen Termine und sammeln Stempel, der Salon plant sein Team und arbeitet den Tag ab. Alles läuft im Demo-Modus mit einem erfundenen Beispielsalon.

## Online

Die Seite läuft über GitHub Pages: `https://patrickkies-web.github.io/friseur/`

- `index.html` ist die Willkommensseite für Besucher: Salon vorstellen, Preise, Team, Anfahrt, und alles führt zum Buchen.
- `app.html` ist die App (Kundenseite, Salon, Mein Platz).

**Fotos einpflegen:** Was wohin gehört, steht in `fotos/LIESMICH.md`. Solange ein Foto fehlt, zeigt die Seite an der Stelle einen gestrichelten Rahmen mit Dateinamen und Beschreibung.

**Texte, Team, Zeiten, Preise:** stehen in `js/config.js`. Ändert sich die Datei, setzt die Demo ihre Beispieldaten im Browser beim nächsten Laden neu auf.

**Rechtliches:** `impressum.html` und `datenschutz.html` sind Vorlagen und müssen vor dem Einsatz für einen echten Salon ausgefüllt werden.

## Was drin ist

**Kundenseite**

- **Start**: Beispielsalon mit den nächsten freien Terminen, Team mit Arbeitstagen, Öffnungszeiten.
- **Termin**: Buchung in fünf Schritten, immer nur einer sichtbar: Leistung, Person (beim Vornamen oder „egal, wer frei ist"), Tag, Uhrzeit, Bestätigen. Der schnellste Termin geht mit einem Tipp. Bei „egal" bekommt jede Uhrzeit die Person, die an dem Tag bisher am wenigsten Termine hat, so verteilen sich die Buchungen gleichmäßig.
- **Preise**: Preisliste aus den Kategorien des Salons.
- **Karte**: Konto anlegen (Name, Handy oder E-Mail, nichts wird geprüft) und Stempelkarte. Zehn bestätigte Besuche ergeben einen Gutschein.

**Salon**

- **Echtbetrieb**: Warteliste als Chips, die mit der Restzeit die Farbe wechseln und sich aufklappen lassen; wer dran oder überfällig ist, bekommt einen abgesetzten Rand. Dazu die gerade aktiven Gäste mit Mitarbeiter, Aufrufen, Besuch bestätigen (gibt auf Wunsch den Stempel), nicht erschienen. Jede Person sieht ihren Tag als Zeitleiste und kann durch die Tage blättern.
- **Zentrale**: Team anlegen, Schichten auf Tage tippen, Arbeitszeit je Tag im Stundenraster malen (60, 30 oder 15 Minuten), krank melden.
- **Kunden**: Alle Konten mit Besuchen, Abständen und Rhythmus. Zeigt, wer bald fällig oder überfällig ist.
- **Angebot**: Eigene Kategorien, Leistungen, Preise und Kurzbeschreibungen. Änderungen stehen sofort auf der Kundenseite.
- **Analyse**: Termine je Stunde, Besetzung je Tag, Auslastung, Umsatz laut Buchungen, häufigste Leistungen.

**Mein Platz**

- Jede Person im Team wählt sich auf ihrem Gerät (Handy oder Tablet am Spiegel) einmal per PIN aus. Das Gerät merkt sich das.
- Danach sieht sie nur noch den eigenen Gast, groß und mit großen Knöpfen, darunter wer danach kommt und den eigenen Tag als Zeitleiste.
- Die PIN steht in der Zentrale bei der Person. In der Demo: Mira 1111, Jonas 2222, Leyla 3333, Tom 4444.

Oben rechts wechselt man zwischen Kunde, Salon und Platz.

**Weniger tippen**

- **Erscheinen als Standard**: Ist ein Termin vorbei, gilt der Gast als da gewesen und bekommt seinen Stempel. Getippt wird nur noch, wenn jemand nicht kommt. Laufende Gäste werden erst 30 Minuten nach dem geplanten Ende bestätigt, frühere Tage sofort. Abschaltbar unten im Echtbetrieb; „Doch nicht erschienen" korrigiert einen Fehler mit einem Tipp.
- **Fertig und Nächster**: Ein Tipp bestätigt den aktuellen Gast und ruft den nächsten desselben Friseurs auf, wenn dessen Termin in spätestens 30 Minuten ist. Ein Rückgängig nimmt beides zurück.
- **Laufkunde**: Im Echtbetrieb und auf „Mein Platz" Leistung antippen, fertig. Die App nimmt, wer zuerst frei ist, und sagt „Jetzt drannehmen" oder nennt die Uhrzeit. Wer früher fertig ist, gibt die gewonnene Zeit gleich frei.
- **Krank**: Hat jemand Krankgemeldetes noch Gäste, verteilt ein Tipp sie auf Kollegen, die zur selben Zeit da sind und frei haben. Die Chips zeigen danach „statt Mira". Was bei niemandem passt, bleibt mit Hinweis liegen.
- **Stempel**: Kein Haken mehr auf jeder Karte. Dort steht nur, was passiert („Bekommt Stempel 4 von 10"). Wer ausnahmsweise keinen Stempel geben will, findet „War da, aber ohne Stempel" unter den drei Punkten.
- **Woche wiederholen** (Zentrale): Eine fertig geplante Woche gilt mit einem Tipp für die nächsten 2, 4, 8 oder 12 Wochen, auf Wunsch fürs ganze Team. Krankmeldungen bleiben stehen.
- **Verschieben statt Anrufen** (Kundenseite): Kunden verschieben ihren Termin selbst. Der alte Termin bleibt, bis der neue sicher steht.
- **Vorschlag für den nächsten Besuch** (Kundenseite): Wer regelmäßig kommt und gerade keinen Termin hat, bekommt den passenden Tag mit gleicher Leistung und gleicher Person vorgeschlagen.
- **Nächsten aufrufen** erscheint nur, wenn ein Friseur frei ist und sein nächster Gast in spätestens 30 Minuten kommt. Auf „Mein Platz" gibt es den großen Aufruf-Knopf ebenso erst dann; davor schlägt die App einen Laufkunden vor.

**Ruhig bedienen**: Was man im Salon tut (aufrufen, bestätigen, nicht erschienen, absagen, löschen, zurücksetzen), passiert sofort und lässt sich im Hinweis darunter mit „Rückgängig" zurücknehmen. Es gibt deshalb keine „Wirklich?"-Fragen. Änderungen gleiten über, statt zu springen: Ein aufgerufener Gast wandert aus der Warteliste nach „Gerade aktiv", ein bestätigter weiter nach „Erledigt". Dialoge lassen sich auf dem Handy nach unten wegziehen. Wer weniger Bewegung eingestellt hat, bekommt die Änderungen ohne Animation.

## Starten

Es gibt keinen Build-Schritt und keine Abhängigkeiten. Die Seite braucht nur einen einfachen Webserver, weil sie JavaScript-Module lädt:

```
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen (Willkommensseite) oder `http://localhost:8000/app.html` (App).

## Aufbau

```
index.html          Willkommensseite für Besucher
app.html            Rahmen der App
impressum.html      Vorlage Impressum
datenschutz.html    Vorlage Datenschutz
fotos/              Fotos der Willkommensseite, siehe fotos/LIESMICH.md
fonts/              Schrift Urbanist (SIL Open Font License), liegt im Projekt
css/fonts.css       bindet die Schrift ein
css/theme.css       Farben, Schrift, Rundungen eines Salons
css/app.css         Aufbau und Bausteine
css/site.css        nur für die Willkommensseite
js/site.js          füllt die Willkommensseite aus denselben Daten wie die App
js/config.js        Salon: Name, Öffnungszeiten, Stempelkarte, Startwerte fürs Angebot
js/store.js         Daten, Regeln (freie Termine, Stempel, Rhythmus) und Beispieldaten
js/dates.js         Datum und Uhrzeit
js/ui.js            Bausteine: Elemente, Symbole, Dialog, Kalender
js/live.js          Gemeinsames für Echtbetrieb und Mein Platz: Aktionen, Termin-Blatt, Zeitleiste
js/app.js           Bereiche und Navigation
js/views/           je Bereich eine Datei
```

Für einen neuen Salon ändert man `js/config.js` und `css/theme.css`. Den Rest teilen sich alle Salons.

## Demo-Uhr

Damit der Echtbetrieb zu jeder Tageszeit etwas zeigt, läuft die Demo mit einer eigenen Uhr. Sie steht am Tag der Beispieldaten kurz nach dem laufenden Termin. Ein Tipp auf die Uhrzeit im Echtbetrieb stellt sie vor oder zurück oder schaltet auf die echte Uhrzeit. Auch die freien Termine für Kunden richten sich nach dieser Uhr.

## Was die Demo noch nicht kann

- **Daten liegen nur im Browser** (`localStorage`). Kunde und Salon sehen dieselben Daten nur auf demselben Gerät. Für den echten Betrieb braucht es einen Server; dafür sind `load()` und `save()` in `js/store.js` die Stelle zum Andocken.
- **Keine echte Anmeldung**, es wird nichts geprüft und nichts verschickt. Der Knopf „Erinnern" im Kundenstamm zeigt nur, wo die Erinnerung später losgeht.
- **Keine Kasse.** Eine Kasse braucht in Deutschland eine zertifizierte Sicherheitseinrichtung (TSE).

## Nächste Schritte

1. Server und echte Konten, damit Kunde und Salon auf verschiedenen Geräten arbeiten.
2. Erinnerungen per E-Mail oder SMS, ausgelöst vom Rhythmus aus dem Kundenstamm, mit Einwilligung der Kunden.
3. Mehrere Salons aus einer Installation: Konfiguration je Salon statt einer Datei.

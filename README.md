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

- **Echtbetrieb**: Oben „Im Salon" mit einer Spalte je Person im Team (am Handy untereinander, am Tablet nebeneinander). Darin steht, ob die Person bedient, frei ist, Pause oder Feierabend hat, darunter als Balken der Gast im Stuhl (mit „Fertig") und der nächste Gast mit Uhrzeit und Restzeit. Wer schon da ist, wird grün und rückt direkt unter den Gast im Stuhl. Antippen eines Balkens zeigt alle Möglichkeiten: Kümmern, Ist da, Nicht erschienen, War da, Absagen. Darunter „Später heute" mit allen weiteren Terminen, Erledigtes und die Uhr. Ein Tipp auf einen Namen zeigt den Tag der Person als Zeitleiste.
- **Zentrale**: Team anlegen, Schichten auf Tage tippen, Arbeitszeit je Tag im Stundenraster malen (60, 30 oder 15 Minuten), krank melden.
- **Kunden**: Alle Konten mit Besuchen, Abständen und Rhythmus. Zeigt, wer bald fällig oder überfällig ist.
- **Angebot**: Eigene Kategorien, Leistungen, Preise und Kurzbeschreibungen. Änderungen stehen sofort auf der Kundenseite.
- **Analyse**: Termine je Stunde, Besetzung je Tag, Auslastung, Umsatz laut Buchungen, häufigste Leistungen.

**Mein Platz**

- Jede Person im Team wählt sich auf ihrem Gerät (Handy oder Tablet am Spiegel) einmal per PIN aus. Das Gerät merkt sich das.
- Danach sieht sie nur noch den eigenen Gast, groß und mit großen Knöpfen, darunter wer danach kommt und den eigenen Tag als Zeitleiste.
- Die PIN steht in der Zentrale bei der Person. In der Demo: Mira 1111, Jonas 2222, Leyla 3333, Tom 4444.

Oben rechts wechselt man zwischen Kunde, Salon und Platz, daneben die Sprache.

**Sprachen**: Deutsch, Englisch, Türkisch, Arabisch (von rechts nach links), Rumänisch, Bulgarisch, Polnisch, Russisch und Ukrainisch. Beim ersten Besuch gilt die Sprache des Geräts, die Wahl gilt danach für App und Willkommensseite. Die Beispielleistungen sind mit übersetzt; was der Salon selbst einträgt, steht so da, wie er es schreibt.

**Weniger tippen**

- **Erscheinen als Standard**: Ist ein Termin vorbei, gilt der Gast als da gewesen und bekommt seinen Stempel. Getippt wird nur noch, wenn jemand nicht kommt. Laufende Gäste werden erst 30 Minuten nach dem geplanten Ende bestätigt, frühere Tage sofort. Abschaltbar unten im Echtbetrieb; „Doch nicht erschienen" korrigiert einen Fehler mit einem Tipp.
- **Fertig und Nächster**: Ein Tipp bestätigt den aktuellen Gast und ruft den nächsten desselben Friseurs auf, wenn dessen Termin in spätestens 30 Minuten ist. Ein Rückgängig nimmt beides zurück.
- **Krank**: Hat jemand Krankgemeldetes noch Gäste, verteilt ein Tipp sie auf Kollegen, die zur selben Zeit da sind und frei haben. Die Chips zeigen danach „statt Mira". Was bei niemandem passt, bleibt mit Hinweis liegen.
- **Stempel**: Kein Haken mehr auf jeder Karte. Dort steht nur, was passiert („Bekommt Stempel 4 von 10"). Wer ausnahmsweise keinen Stempel geben will, findet „War da, aber ohne Stempel" unter den drei Punkten.
- **Woche wiederholen** (Zentrale): Eine fertig geplante Woche gilt mit einem Tipp für die nächsten 2, 4, 8 oder 12 Wochen, auf Wunsch fürs ganze Team. Krankmeldungen bleiben stehen.
- **Verschieben statt Anrufen** (Kundenseite): Kunden verschieben ihren Termin selbst. Der alte Termin bleibt, bis der neue sicher steht.
- **Vorschlag für den nächsten Besuch** (Kundenseite): Wer regelmäßig kommt und gerade keinen Termin hat, bekommt den passenden Tag mit gleicher Leistung und gleicher Person vorgeschlagen.
- **Ankommen**: Nach dem Buchen steht in der Bestätigung, dass man sich im Laden meldet. Am Tag des Termins hat die Karte des Kunden ab einer Stunde vorher den Knopf „Ich bin da". Im Salon geht es über „Gast ist da": Namen tippen, antippen, fertig. Der Gast wird bei seiner Person grün und steht direkt unter dem, der gerade im Stuhl sitzt. „Fertig und Nächster" nimmt dann genau ihn dran, mit einem Tipp und ohne Scrollen. Ist die eigene Person noch beschäftigt und eine Kollegin frei, bietet der Balken „Jonas ist frei und übernimmt" an.
- **Regeln dahinter**: Ein Termin heute ist entweder wartend, da, im Stuhl oder erledigt. Wer da ist, steht bei seiner Person vorn; wer schon im Stuhl saß, gilt als da; wer da ist, bekommt kein „Nicht erschienen" (erst „Doch nicht da") und wird nicht von selbst als „war da" bestätigt, solange er wartet. Nicht erschienen und Absagen nehmen „da" wieder weg.

**Ruhig bedienen**: Was man im Salon tut (aufrufen, ist da, bestätigen, nicht erschienen, absagen, löschen, zurücksetzen), passiert sofort und lässt sich im Hinweis darunter mit „Rückgängig" zurücknehmen. Es gibt deshalb keine „Wirklich?"-Fragen. Änderungen gleiten über, statt zu springen: Ein aufgerufener Gast wandert in der Spalte seiner Person nach oben, ein bestätigter weiter nach „Erledigt". Dialoge lassen sich auf dem Handy nach unten wegziehen. Wer weniger Bewegung eingestellt hat, bekommt die Änderungen ohne Animation.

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
js/live.js          Gemeinsames für Echtbetrieb und Mein Platz: Zustände eines Termins, Aktionen, Ankommen, Zeitleiste
js/i18n.js          Sprachen: t() und tn() holen Übersetzungen, Richtung für Arabisch
js/lang/            je Sprache eine Datei, erzeugt aus tools/texte.mjs
tools/texte/        alle Übersetzungen, je Zeile Deutsch und acht Sprachen
tools/sprachen.mjs  erzeugt js/lang/ und meldet fehlende Übersetzungen
js/app.js           Bereiche und Navigation
js/views/           je Bereich eine Datei
```

Für einen neuen Salon ändert man `js/config.js` und `css/theme.css`. Den Rest teilen sich alle Salons.

**Neue Texte übersetzen**: Im Code stehen Texte auf Deutsch in `t('…')`. Neue Texte in `tools/texte/` mit den acht Übersetzungen eintragen und `node tools/sprachen.mjs` ausführen. Das Skript schreibt `js/lang/` neu und meldet, was fehlt oder wo ein Platzhalter wie `{name}` nicht passt.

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

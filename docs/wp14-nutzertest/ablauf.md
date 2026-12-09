# Nutzertest mit fünf Lernenden (WP-14) – Ablaufplan

Stand 2026-12-09. Vorbereitet, noch nicht durchgeführt. Die Abnahme von WP-14 setzt echte Ergebnisse von fünf Personen voraus; vorher bleibt das Paket offen.

## Ziel

Fünf deutschsprachige Anfängerinnen und Anfänger nutzen Habla zwei Wochen lang. Gemessen wird, ob sie in den gelernten Einheiten besser hören, abrufen und sprechen (Vor- und Nachtest der App), wie viel und wie regelmäßig sie lernen, und was ihnen hilft oder sie stört (Interview am Ende).

## Wer teilnehmen kann

- Erwachsen (ab 18), Deutsch als Erst- oder sehr sichere Zweitsprache
- Spanisch höchstens Anfänger: kein Kurs, keine Lern-App länger als ein paar Stunden, kein längerer Aufenthalt in einem spanischsprachigen Land
- Ein Smartphone oder Computer mit Chrome, Edge oder Safari; Mikrofon wünschenswert, aber nicht nötig
- Zeit für etwa 10 bis 15 Minuten am Tag über 14 Tage und ein Gespräch von etwa 30 Minuten am Ende
- Keine engen Angehörigen der Projektleitung, damit die Rückmeldungen möglichst offen sind (nach Möglichkeit)

Ersatz: Eine sechste Person einplanen. Fällt jemand aus, reicht es, wenn fünf vollständig sind; die Auswertung nennt die übrigen trotzdem.

## Vorbereitung (Projektleitung)

1. App bereitstellen, damit alle sie unter derselben Adresse öffnen können: **https://bifrost1981.github.io/habla/** (GitHub Pages, freigegeben am 2026-12-09, mit Lolas Aufnahmen). Auf dem Handy über „Zum Home-Bildschirm“ wie eine App ablegen.
2. Teilnahmecodes vergeben: T1, T2, … in der Reihenfolge der Zusage. Die Zuordnung Code → Name steht nur in einer Liste der Projektleitung außerhalb des Repositorys (Papier oder eigene Datei), nie in Git.
3. Einwilligungserklärung (`einwilligung.md`) ausdrucken oder als PDF schicken, Platzhalter in eckigen Klammern ausfüllen.
4. Ordner `testdaten/studie/` anlegen (von Git ausgeschlossen) und darin `einwilligungen.json` führen: `{ "T1": "2027-01-04", … }` – Code und Datum der Unterschrift, kein Name.

## Tag 0: Einstieg (etwa 20 Minuten, gern gemeinsam per Video)

1. Einwilligung erklären, Fragen beantworten, unterschreiben lassen. Datum in `einwilligungen.json` eintragen. Erst danach geht es los.
2. Teilnahmecode mitteilen.
3. App öffnen, Onboarding durchgehen: Aussprache Spanien, Tagesziel 10 oder 15 Minuten, Mikrofon testen.
4. **Vortest Einheit 1** machen (das Onboarding bietet ihn an). Wichtig: nicht überspringen. Ohne Vortest gibt es für die Einheit keine Veränderung.
5. Erste Lektion anfangen.

## Tag 1 bis 13: Lernen

- Jeden Tag etwa 10 bis 15 Minuten, möglichst an vielen Tagen. Wer einen Tag auslässt, macht einfach weiter.
- **Vor jeder neuen Einheit** den Vortest machen. Der Lernpfad bietet ihn an, solange in der Einheit noch keine Lektion gelernt ist.
- **Nach der letzten Lektion einer Einheit** den Nachtest machen. Er ist offen, sobald alle Lektionen der Einheit fertig sind.
- Geschichten, Rollenspiele und Wiederholungen nach Lust und Laune.
- Probleme (App hängt, Ton fehlt, Erkennung versteht nichts) gleich melden, am besten mit Uhrzeit und Bildschirmfoto.
- Erinnerung durch die Projektleitung höchstens zweimal: an Tag 4 und Tag 10, kurz und freundlich.

Erfahrungswert aus dem Kurs: Eine Einheit hat fünf Lektionen. In zwei Wochen sind ein bis drei Einheiten realistisch. Wichtig ist nicht die Menge, sondern Vor- und Nachtest für jede begonnene Einheit.

## Tag 14: Abschluss (etwa 40 Minuten)

1. Für jede fertige Einheit, deren Nachtest noch fehlt, jetzt den Nachtest machen. Für eine angefangene, aber nicht fertige Einheit gibt es keinen Nachtest.
2. In den Einstellungen unter **„Nutzertest: Ergebnisse herunterladen“** den Teilnahmecode eingeben und die Datei herunterladen. Sie heißt `habla-nutzertest-T3-JJJJ-MM-TT.json`.
3. Die Datei an die Projektleitung schicken (E-Mail oder Messenger). Sie enthält keinen Namen und keine Aufnahmen; wer mag, kann sie vorher mit einem Texteditor ansehen.
4. Interview nach `interviewleitfaden.md` (etwa 30 Minuten). Notizen unter dem Teilnahmecode, ohne Namen.

## Auswertung (Projektleitung)

1. Alle Ergebnisdateien in `testdaten/studie/` legen, `einwilligungen.json` daneben.
2. Prüfen und Bericht erzeugen:

   ```bash
   npm run studie -- --pruefen --bericht docs/wp14-nutzertest/ergebnis.md
   ```

   Rückgabecode 0 heißt: mindestens fünf Personen mit Einwilligung, je mindestens eine Einheit mit Vor- und Nachtest und mindestens 14 Tage Lernzeitraum (erster bis letzter Lerntag). Sonst stehen die fehlenden Punkte unter „Offene Punkte“ im Bericht. Ungültige Dateien (zum Beispiel mit zusätzlichen Feldern) werden abgelehnt und genannt.
3. Im Bericht unter einer eigenen Überschrift die Interviews zusammenfassen: wiederkehrende Themen, je Thema wie viele der fünf, kurze Zitate ohne Namen. Danach: Was wird geändert, was nicht, und warum.
4. Abnahme: `ergebnis.md` committen (nur zusammengefasste Werte und Codes), Freigabe der Projektleitung, `python3 scripts/project_gate.py finish --package WP-14`.

## Was gemessen wird – und was nicht

- Vor- und Nachtest haben in einer Einheit dieselben Aufgaben, je vier für Hören, Abruf und Sprechen. Bei fünf Personen sind das Hinweise, keine statistisch belastbaren Ergebnisse. Die Auswertung zeigt deshalb Median, Mittel und Spanne, keine Signifikanz.
- Ohne Mikrofon wird Sprechen nicht gemessen (in der Tabelle „–“), nicht als 0 gewertet.
- Lernzeit misst die App selbst: die Zeit vom Öffnen bis zum Verlassen einer Lektion, eines Tests, einer Hörgeschichte oder eines Rollenspiels. Pausen innerhalb davon zählen mit (bei Lektionen höchstens 30 Minuten je Lektion); Zeit im Lernpfad oder in den Einstellungen zählt nicht. Die Minuten sind also eine obere Schätzung.
- Nicht gemessen: Behalten nach längerer Zeit, freies Sprechen außerhalb des Kurses.

## Datenschutz in Kürze

- Die App speichert alles nur im Browser der Testperson; Habla hat keinen Server.
- An die Projektleitung geht nur die Ergebnisdatei, die die Testperson selbst herunterlädt und schickt. Inhalt: Teilnahmecode, Vor- und Nachtests (Sätze des Kurses und richtig/falsch), Lernzeit je Tag, erledigte Lektionen mit Trefferquote, Ergebnisse von Geschichten und Rollenspielen, Zahl der Wiederholungen, Aussprache, Tagesziel, Sprechübungen an/aus, Serie. Kein Name, keine Aufnahmen, keine Stimmenkennung, keine eigenen Eingaben.
- Die Spracherkennung übernimmt der Browser: Chrome und Edge schicken die Aufnahme dafür an Google bzw. Microsoft, Safari an Apple (teils auf dem Gerät). Das steht auch in der Einwilligung. Wer das nicht möchte, schaltet in den Einstellungen die Sprechübungen ab.
- Ergebnisdateien und die Liste Code → Name bleiben außerhalb von Git; ins Repository kommt nur der zusammengefasste Bericht.

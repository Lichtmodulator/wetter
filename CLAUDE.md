# Projektregeln Sucrow Wetter

1. Nutzung: vor allem auf dem iPhone als Web-App (Home-Bildschirm); Zielgruppe ist ein Immobilien- und Drohnenfotograf in NRW.
2. Genauigkeit vor Optik: Jede Zahl hat eine Quelle und einen Zeitstempel. Fehlende Daten werden als „–“ bzw. „fehlt“ gezeigt, nie erfunden.
3. **Blindtest-Regel (aus Fehler gelernt, 21.12.2026):** Eine Korrektur oder Gewichtung kommt nur in die App, wenn ein Blindtest zeigt, dass sie hilft (lernen auf Tag 30–15 zurück, prüfen an den letzten 14 Tagen gegen DWD-Messungen). Die App prüft das bei jedem Öffnen selbst und schaltet Korrekturen sonst ab.
4. Eine Datenquelle pro Tag: Kopfzeile, Tageszeiten und 3-Stunden-Blöcke eines Tages rechnen immer aus derselben Quelle (Tage 1–3 Einzelmodelle + MOSMIX, ab Tag 4 Ensembles).
5. Vor jedem Hochladen: Syntaxcheck → Testlauf mit Testdaten → nach dem Hochladen Live-Test mit echten Daten im Browser (iPhone-Größe, Konsole ohne Fehler).
6. Nach jeder Änderung `APP_V` in `index.html` und `version.json` erhöhen, sonst kommt das Update nicht automatisch an.
7. Darstellung: Gelb = Sonne, Blau = Regen; Symbole und Grafik vor Text; Deutsch, °C, km/h, mm.
8. Drohnen-Ampel = Faustregel (Böen bis 60 % der Herstellerangabe grün, über 85 % rot), keine amtliche Freigabe; Luftraum immer über dipul.de prüfen.
9. Nur Dienste ohne API-Schlüssel und Kosten (Open-Meteo nicht-kommerziell, Bright Sky/DWD, DWD-Kartendienst maps.dwd.de, NOAA SWPC, OpenStreetMap). Beim DWD-Kartendienst immer den neuesten Modelllauf (REFERENCE_TIME) mitgeben, sonst kommt ein älterer Lauf. Neue Dienste nur nach Rücksprache. Schriften und Bibliotheken möglichst lokal ausliefern (keine Google Fonts).
10. Ehrlich bleiben: Ab Tag 7 heißt es „Tendenz“; Unsicherheit wird gezeigt, nicht versteckt.
11. **Raster-Regel (aus Fehler gelernt, 21.12.2026):** Rasterdaten (Radar, Karten) erst freigeben, wenn ein Live-Vergleich mit einer unabhängigen amtlichen Karte (z. B. DWD-Kartendienst) passt. Rastergröße immer gegen die Datenlänge prüfen; Testdaten müssen das echte Format nachbilden.
12. Shooting-Alert und Fotozeiten nur im Fotolicht: Sonne mind. 6° über dem Horizont (`FOTO_EL`; Wunsch Alexander 22.12.2026 – im Winter ab ca. 15:30 Uhr zu dunkel).
13. **Mess-Regel (aus Fehler gelernt, 22.12.2026):** Als „gemessen“ gilt nur ein echter Stationswert. Bright-Sky-Lückenfüller aus MOSMIX (`fallback_source` vom Typ forecast) werden verworfen; vergangene Stunden zeigen die Messung, nicht die alte Vorhersage – mit Stationsname und Entfernung.
14. **Regen-jetzt-Regel (aus Fehler gelernt, 23.12.2026):** Ob es gerade regnet, entscheidet das DWD-Radar am Ort, nicht eine kilometerweit entfernte Station. Ab 0,2 mm/h sofort, feiner Niesel ab 0,1 mm/h erst bei 3 Radarbildern hintereinander. Schwellen nur ändern, wenn `pruefung-radar.html` (Vergleich mit allen DWD-Stationen im Umkreis) besser ausfällt.

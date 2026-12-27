# Sucrow Wetter

Persönliche Wetter-App (privates Projekt, ohne Gewähr) (eine HTML-Datei, läuft auf GitHub Pages).

- 9 Wettermodelle (DWD ICON, ECMWF IFS, ECMWF AIFS, UK Met Office, Météo-France, KNMI, DMI, NOAA GFS, GEM) über Open-Meteo plus DWD MOSMIX über Bright Sky
- Gewichtung nach Trefferquote der letzten 30 Tage (Temperatur, Böen, Regen, Sonne) an der nächsten DWD-Station; neuere Tage zählen mehr
- Sonne am Ort vom Satelliten (EUMETSAT/DWD über Open-Meteo, 10-Minuten-Werte): Anzeige „laut Satellit“ und Korrektur der nächsten 1–4 Stunden
- Sonnen-Prozente für Tag 1–3 wöchentlich an DWD-Stationen geeicht und blind getestet (`lernen/`)
- DWD-Regenradar mit 2-Stunden-Vorhersage, DWD-Unwetterwarnungen
- 14 Tage aus 173 Ensemble-Läufen (DWD, ECMWF, NOAA)
- Shooting-Alert: beste Sonnentage diese und nächste Woche
- Drohnen-Check (DJI Mavic 4 Pro / Mini 4 Pro) und Foto-Check (goldene/blaue Stunde, Sonnenrichtung)

Daten: Deutscher Wetterdienst (über brightsky.dev), Open-Meteo.com (CC BY 4.0), NOAA SWPC. Karte © OpenStreetMap-Mitwirkende. Schrift Inter (SIL OFL 1.1), lokal ausgeliefert. Keine Gewähr.

// Prüft lernen/werte.json gegen die Prüfsumme der Lernseite: node lernen/pruefen.mjs <Prüfsumme>
import {readFileSync} from 'node:fs'; import {createHash} from 'node:crypto';
const t = readFileSync(new URL('./werte.json', import.meta.url), 'utf8').trim(), h = createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16); JSON.parse(t);
if (h !== process.argv[2]) { console.error(`FALSCH: Datei ${h}, erwartet ${process.argv[2]}`); process.exit(1); } console.log('OK ' + h);

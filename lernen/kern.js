// Lernkern "Sonne" für Sucrow Wetter. Läuft im Browser auf lernen/index.html, einmal pro Woche; das Ergebnis steht in lernen/werte.json.
// Vergleicht die Vorhersagen von 9 Modellen (Open-Meteo, Läufe von heute bis 5 Tage vorher) mit der gemessenen
// Sonnendauer an DWD-Stationen (Bright Sky), eicht daraus die Anzeige der App und testet jede Eichung blind:
// Jeder Testtag wird nur mit dem Wissen der Tage davor bewertet.
export const IDS = ['icon_seamless', 'ecmwf_ifs', 'ecmwf_aifs025_single', 'ukmo_seamless', 'meteofrance_seamless', 'knmi_seamless', 'dmi_seamless', 'gfs_seamless', 'gem_seamless'];
export const LEADS = [0, 1, 2, 3, 5];
export const RAIN_MM = .5; // Regen zählt wie in der App erst ab 0,5 mm im Zeitraum (Projektregel 20; bis 30.12.2026 stand hier 0,2)
// Strahlung (28.12.2026, pruefung-strahlung.html): Zusätzlich zur Sonnendauer sagen die Modelle die Sonnenstrahlung voraus. mix = gelernter Sonnenanteil einer Stunde aus beidem,
// danach läuft die Eichung wie bisher. Wird in „mit“ gespeichert und nur benutzt, wenn der Blindtest insgesamt besser war (mit.an).
export const klar = el => { const s = Math.sin(el * Math.PI / 180); return s <= 0 ? null : 1098 * s * Math.exp(-.057 / s); }; // Strahlung bei klarem Himmel (Haurwitz), W/m²
const H = 3600e3, D = 864e5, BS = 'https://api.brightsky.dev', OM = 'https://previous-runs-api.open-meteo.com/v1/forecast', SAT = 'https://satellite-api.open-meteo.com/v1/archive';
const nn = v => v !== null && v !== undefined && Number.isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sig = z => 1 / (1 + Math.exp(-z)), r2 = (v, n = 3) => nn(v) ? +v.toFixed(n) : null;
const mean = f => { const m = f.filter(nn); return m.length ? m.reduce((x, y) => x + y, 0) / m.length : null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
export function elev(ms, lat, lon) { const rad = Math.PI / 180, d = ms / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = 23.439 * rad, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), gm = (18.697374558 + 24.06570982441908 * d) % 24, h = (gm * 15 + lon) * rad - ra; return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(h)) / rad; }
const fmtB = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23'}), hB = ms => +fmtB.format(new Date(ms));
const segOf = sh => sh >= 6 && sh < 12 ? 0 : sh >= 12 && sh < 17 ? 1 : sh >= 17 && sh < 22 ? 2 : -1; // Tageszeiten wie in der App
export const SEG = ['Vormittag', 'Nachmittag', 'Abend'];
// ---- kleine lineare Algebra ----
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
export function logit(X, Y, lam = .5) { const n = X[0].length; let b = Array(n).fill(0); for (let it = 0; it < 15; it++) { const A = Array.from({length: n}, () => Array(n).fill(0)), g = Array(n).fill(0); X.forEach((x, r) => { const p = sig(x.reduce((a, v, j) => a + v * b[j], 0)), w = p * (1 - p) + 1e-6; for (let i = 0; i < n; i++) { g[i] += (Y[r] - p) * x[i]; for (let j = 0; j < n; j++) A[i][j] += w * x[i] * x[j]; } }); for (let i = 1; i < n; i++) { A[i][i] += lam; g[i] -= lam * b[i]; } const d = solve(A, g); b = b.map((v, i) => v + d[i]); if (Math.max(...d.map(Math.abs)) < 1e-5) break; } return b; }
export function ridge(X, Y, lam, b0) { const n = X[0].length, A = Array.from({length: n}, () => Array(n).fill(0)), g = Array(n).fill(0); X.forEach((x, r) => { const e = Y[r] - x.reduce((a, v, j) => a + v * b0[j], 0); for (let i = 0; i < n; i++) { g[i] += e * x[i]; for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; } }); for (let i = 1; i < n; i++) A[i][i] += lam; const d = solve(A, g); return b0.map((v, i) => v + d[i]); }
const iso = t => new Date(t).toISOString().slice(0, 10);

export async function laden({J, now, tage = 86, log = () => {}}) {
  const end = Math.floor(now / D) - 1, start = end - tage + 1, von = iso(start * D), bis = iso(end * D);
  const s = await J(`${BS}/sources?lat=51.1&lon=7.0&max_dist=140000`), cand = new Map();
  for (const q of s.sources) if (q.observation_type === 'current' && q.dwd_station_id && Date.parse(q.last_record) > now - 2 * D) cand.set(q.dwd_station_id, q);
  let st = [];
  const L = [...cand.values()]; let i = 0;
  await Promise.all(Array.from({length: 5}, async () => { while (i < L.length) { const q = L[i++]; try { const j = await J(`${BS}/weather?dwd_station_id=${q.dwd_station_id}&date=${iso((end - 3) * D)}&last_date=${iso((end - 1) * D)}`, 0); if (j.weather.filter(w => nn(w.sunshine)).length >= 40) st.push({id: q.dwd_station_id, name: q.station_name, lat: q.lat, lon: q.lon, d: q.distance}); } catch (e) { /* Station ohne Daten: auslassen */ } } }));
  st.sort((a, b) => a.d - b.d); st = st.slice(0, 8); log('Stationen: ' + st.map(x => x.name).join(', '));
  for (const x of st) {
    const o = await J(`${BS}/weather?dwd_station_id=${x.id}&date=${von}T00:00Z&last_date=${bis}T23:00Z`), ty = Object.fromEntries(o.sources.map(q => [q.id, q.observation_type])); x.obs = new Map();
    for (const w of o.weather) { const ok = k => ty[w.fallback_source_ids?.[k] ?? w.source_id] !== 'forecast'; x.obs.set(Date.parse(w.timestamp) / H, {sun: nn(w.sunshine) && ok('sunshine') ? w.sunshine / 60 : null, t: ok('temperature') ? w.temperature : null, pr: ok('precipitation') ? w.precipitation : null, g: ok('wind_gust_speed') ? w.wind_gust_speed : null}); }
    const v = L => 'sunshine_duration' + (L ? '_previous_day' + L : ''); x.f = {};
    const f = await J(`${OM}?latitude=${x.lat}&longitude=${x.lon}&hourly=${LEADS.map(v).join(',')}&models=${IDS.join(',')}&start_date=${von}&end_date=${bis}&timeformat=unixtime`);
    x.h = f.hourly.time.map(t => t / 3600); for (const L of LEADS) x.f[L] = IDS.map(m => f.hourly[v(L) + '_' + m]?.map(q => nn(q) ? q / 3600 : null) ?? null);
    const rv = L => 'shortwave_radiation' + (L ? '_previous_day' + L : ''), fr = await J(`${OM}?latitude=${x.lat}&longitude=${x.lon}&hourly=${LEADS.map(rv).join(',')}&models=${IDS.join(',')}&start_date=${von}&end_date=${bis}&timeformat=unixtime`);
    x.r = {}; for (const L of LEADS) x.r[L] = IDS.map(m => fr.hourly[rv(L) + '_' + m] ?? null);
    const w = await J(`${OM}?latitude=${x.lat}&longitude=${x.lon}&hourly=temperature_2m_previous_day1,precipitation_previous_day1,wind_gusts_10m_previous_day1&models=${IDS.join(',')}&start_date=${iso((end - 27) * D)}&end_date=${bis}&timeformat=unixtime`);
    x.wx = {h: w.hourly.time.map(t => t / 3600), t: IDS.map(m => w.hourly['temperature_2m_previous_day1_' + m]), pr: IDS.map(m => w.hourly['precipitation_previous_day1_' + m]), g: IDS.map(m => w.hourly['wind_gusts_10m_previous_day1_' + m])};
    const sa = await J(`${SAT}?latitude=${x.lat}&longitude=${x.lon}&hourly=sunshine_duration&models=satellite_radiation_seamless&start_date=${von}&end_date=${bis}&timeformat=unixtime`);
    x.satStd = new Map(sa.hourly.time.map((t, k) => [t / 3600, sa.hourly.sunshine_duration[k]]).filter(q => nn(q[1])).map(q => [q[0], q[1] / 3600]));
    // Die App benutzt die 10-Minuten-Werte (temporal_resolution=native) – deshalb wird auch mit ihnen gelernt; satStd (fertiger Stundenwert) nur zum Vergleich
    x.sat = new Map(); x.takt = null;
    for (let a = start; a <= end; a += 30) { const n = await J(`${SAT}?latitude=${x.lat}&longitude=${x.lon}&hourly=sunshine_duration&models=satellite_radiation_seamless&temporal_resolution=native&start_date=${iso(a * D)}&end_date=${iso(Math.min(end, a + 29) * D)}&timeformat=unixtime`), T = n.hourly.time, V = n.hourly.sunshine_duration, acc = new Map(); x.takt = (T[1] - T[0]) / 60; const per = Math.round(60 / x.takt);
      T.forEach((t, k) => { if (!nn(V[k])) return; const h = Math.ceil(t / 3600), e = acc.get(h) || {s: 0, n: 0}; e.s += V[k]; e.n++; acc.set(h, e); }); for (const [h, e] of acc) if (e.n >= per) x.sat.set(h, Math.min(1, e.s / 3600)); }
    log(`geladen: ${x.name}, Messstunden ${[...x.obs.values()].filter(q => q.sun !== null).length}, Satellit ${x.sat.size}`);
  }
  return {st, start, end};
}

export function rechnen({st, start, end}, {testTage = 56, lern = 60, takt = 7, mit = false} = {}) {
  const days = []; for (let d = start; d <= end; d++) days.push(d);
  // Stunden mit Tageslicht je Tag, wie in der App: Sonnenhöhe zur Stundenmitte > 1°
  for (const x of st) { x.day = new Map(); x.h.forEach((h, k) => { const mid = (h - .5) * H; if (elev(mid, x.lat, x.lon) <= 1) return; const dd = Math.floor((h - .5) / 24); let r = x.day.get(dd); if (!r) x.day.set(dd, r = []); r.push({h, k, seg: segOf(hB((h - 1) * H)), o: x.obs.get(h)?.sun ?? null, foto: elev((h - 1) * H + 900e3, x.lat, x.lon) >= 6 && elev((h - 1) * H + 2700e3, x.lat, x.lon) >= 6, m: Object.fromEntries(LEADS.map(L => { const v = IDS.map((_, j) => x.f[L][j]?.[k]).filter(nn); return [L, v.length >= 4 ? mean(v) : null]; })), r: Object.fromEntries(LEADS.map(L => { const v = IDS.map((_, j) => x.r?.[L]?.[j]?.[k]).filter(nn); return [L, v.length >= 4 ? Math.min(1.2, mean(v) / klar(elev(mid, x.lat, x.lon))) : null]; })), sat: x.sat.get(h) ?? null, std: x.satStd.get(h) ?? null}); }); }
  const segs = (x, d) => { const r = x.day.get(d) || []; return [0, 1, 2].map(s => r.filter(q => q.seg === s)).map(hs => hs.length >= 2 && hs.every(q => q.o !== null) ? hs : null); };
  // bisheriges Verfahren der App: Gewichte und Korrektur aus 30 Tagen der eigenen Station
  const appL = (x, d) => { const R = IDS.map(() => ({W: 0, ae: 0, so: 0, sf: 0, n: 0})); for (let k = Math.max(start, d - 30); k < d; k++) { const r = x.day.get(k); if (!r || r.some(q => q.o === null)) continue; const o = r.reduce((a, q) => a + q.o, 0), w = .5 ** ((d - k) / 10); IDS.forEach((_, j) => { const v = r.map(q => x.f[1][j]?.[q.k]); if (!v.every(nn)) return; const f = v.reduce((a, b) => a + b, 0), e = R[j]; e.n++; e.W += w; e.ae += w * Math.abs(f - o); e.so += w * o; e.sf += w * f; }); }
    const raw = R.map(r => r.n >= 7 ? 1 / ((r.ae / r.W) ** 2 + .25) : null), sum = raw.filter(nn).reduce((a, b) => a + b, 0), m = med(raw.filter(nn).map(v => v / sum)) ?? 1 / IDS.length; return {w: raw.map(v => .5 * (nn(v) ? v / sum : m) + .5 / IDS.length), fac: R.map(r => r.sf > .5 ? clamp(1 - .5 * (1 - r.so / r.sf), .4, 1.3) : 1)}; };
  const wavg = (v, w) => { let s = 0, sw = 0; v.forEach((q, j) => { if (nn(q)) { s += w[j] * q; sw += w[j]; } }); return sw ? s / sw : null; };
  // Beide Rechnungen (ohne/mit Strahlung) auf genau denselben Stunden vergleichen; ohne mix ist wert() der reine Modellanteil
  if (st.every(x => x.r)) for (const x of st) for (const r of x.day.values()) for (const q of r) for (const L of LEADS) if (q.r[L] === null) q.m[L] = null;
  const wert = (mx, q, L) => mx?.[L] ? clamp(mx[L][0] + mx[L][1] * q.m[L] + mx[L][2] * q.r[L], 0, 1) : q.m[L];
  // ---- Eichung lernen (nur Tage < d) ----
  const KS = [1, 2, 3, 4];
  const lerne = (d, sts = st, wahr = q => q.o, nur = LEADS) => {
    const out = {chance: {}, stunde: {}, kurz: {}, mix: null};
    if (mit) { out.mix = {}; for (const L of nur) { const X = [], Y = []; for (const x of sts) for (let k = Math.max(start, d - lern); k < d; k++) for (const q of x.day.get(k) || []) if (q.o !== null && q.m[L] !== null) { X.push([1, q.m[L], q.r[L]]); Y.push(q.o); } if (X.length >= 200) out.mix[L] = ridge(X, Y, 1, [0, 1, 0]); } }
    for (const L of nur) { const X = [], Y = [], Xh = [], Yh = [];
      for (const x of sts) for (let k = Math.max(start, d - lern); k < d; k++) { for (const hs of segs(x, k)) { if (!hs || hs.some(q => q.m[L] === null)) continue; X.push([1, mean(hs.map(q => wert(out.mix, q, L)))]); const w = hs.map(wahr); if (w.some(v => v === null)) { X.pop(); continue; } Y.push(mean(w) >= .5 ? 1 : 0); } for (const q of x.day.get(k) || []) if (q.o !== null && q.m[L] !== null) { Xh.push([1, wert(out.mix, q, L)]); Yh.push(q.o); } }
      if (X.length < (sts.length > 1 ? 100 : 25)) continue; out.chance[L] = logit(X, Y); out.stunde[L] = ridge(Xh, Yh, 1, [0, 1]); }
    if (nur === LEADS) for (const k of KS) { const X = [], Y = []; for (const x of sts) for (let t = Math.max(start, d - lern); t < d; t++) { const r = x.day.get(t); if (!r) continue; for (let i = 0; i + k < r.length; i++) { const q = r[i], z = r[i + k]; if (z.h !== q.h + k || q.sat === null || z.o === null || z.m[0] === null || q.m[0] === null) continue; X.push([1, wert(out.mix, z, 0), q.sat, wert(out.mix, q, 0)]); Y.push(z.o); } } if (X.length >= 200) out.kurz[k] = ridge(X, Y, 1, [0, 1, 0, 0]); }
    return out; };
  // ---- Blindtest ----
  const T0 = end - testTage + 1, neu = () => ({n: 0, br: 0, h: 0, m: 0, fa: 0, cr: 0, bins: Array.from({length: 5}, () => [0, 0, 0])}), nS = () => ({n: 0, ae: 0, b: 0}), P = {}, S = {}, K = {}, Wo = {}, faelle = [], B = {ohne: neu(), mit: neu()};
  const add = (r, p, y) => { r.n++; r.br += (p - y) ** 2; if (p >= .5) y ? r.h++ : r.fa++; else y ? r.m++ : r.cr++; const b = r.bins[Math.min(4, Math.floor(p * 5))]; b[0]++; b[1] += p; b[2] += y; };
  const addS = (r, p, o) => { r.n++; r.ae += Math.abs(p - o); r.b += p - o; };
  const wk = d => { const t = new Date(d * D), th = new Date(t); th.setUTCDate(t.getUTCDate() + 3 - (t.getUTCDay() + 6) % 7); const j = Date.UTC(th.getUTCFullYear(), 0, 4), jw = new Date(j); return th.getUTCFullYear() + '-W' + String(1 + Math.round(((th - j) / D - 3 + (jw.getUTCDay() + 6) % 7) / 7)).padStart(2, '0'); };
  // Lernort-Vergleich (1 Tag vorher): alle Stationen | ohne die Station, an der geprüft wird (= Ort ohne eigene Station) | nur der Satellit am Ort selbst
  const LO = {alle: neu(), ohne_eigene_station: neu(), nur_satellit_am_ort: neu()}; let co = null;
  // takt = 7: Im Test wird wie im echten Betrieb nur einmal pro Woche neu geeicht
  let c = null; const erst = Math.max(T0, start + 25);
  for (let d = erst; d <= end; d++) {
    if (!c || (d - erst) % takt === 0) { c = lerne(d); if (takt > 1 && !mit) co = st.map(x => [lerne(d, st.filter(y => y !== x), q => q.o, [1]).chance[1], lerne(d, [x], q => q.sat, [1]).chance[1]]); }
    for (const x of st) { const a = appL(x, d), r = x.day.get(d); if (!r) continue;
      for (const L of LEADS) { if (!c.chance[L]) continue; const p = P[L] ||= {bisher: neu(), neu: neu()};
        segs(x, d).forEach((hs, si) => { if (!hs || hs.some(q => q.m[L] === null)) return; const o = mean(hs.map(q => q.o)), y = o >= .5 ? 1 : 0;
          const alt = wavg(IDS.map((_, j) => { const v = hs.map(q => x.f[L][j]?.[q.k]); return v.every(nn) ? v.filter(z => z * a.fac[j] >= 1 / 3).length / v.length : null; }), a.w), mm = mean(hs.map(q => wert(c.mix, q, L))), pn = sig(c.chance[L][0] + c.chance[L][1] * mm);
          add(p.bisher, alt, y); add(p.neu, pn, y);
          if (L === 1 && co) { const [e1, e2] = co[st.indexOf(x)]; if (e1 && e2) { add(LO.alle, pn, y); add(LO.ohne_eigene_station, sig(e1[0] + e1[1] * mm), y); add(LO.nur_satellit_am_ort, sig(e2[0] + e2[1] * mm), y); } }
          if (L === 1) { const w = Wo[wk(d)] ||= {bisher: neu(), neu: neu(), von: iso(d * D)}; w.bis = iso(d * D); add(w.bisher, alt, y); add(w.neu, pn, y); if (d > end - 14) faelle.push({tag: iso(d * D), station: x.name, zeit: SEG[si], gemessen_anteil: r2(o, 2), chance_neu: r2(pn, 2), chance_bisher: r2(alt, 2), modelle_sonnig: IDS.filter((_, j) => { const v = hs.map(q => x.f[1][j]?.[q.k]); return v.every(nn) && mean(v) >= .5; }).length, satellit: r2(mean(hs.map(q => q.sat)), 2), fehler: Math.abs(pn - o)}); } });
        if (r.every(q => q.o !== null && q.m[L] !== null)) { const o = r.reduce((z, q) => z + q.o, 0), e = S[L] ||= {bisher: nS(), neu: nS()}; const f = wavg(IDS.map((_, j) => { const v = r.map(q => x.f[L][j]?.[q.k]); return v.every(nn) ? v.reduce((z, q) => z + q, 0) * a.fac[j] : null; }), a.w); if (nn(f)) { addS(e.bisher, f, o); addS(e.neu, r.reduce((z, q) => z + clamp(c.stunde[L][0] + c.stunde[L][1] * wert(c.mix, q, L), 0, 1), 0), o); } } }
      // Kurzfrist: letzte Satellitenstunde -> nächste 1–4 Std.
      const w0 = q => wert(c.mix, q, 0), E0 = q => clamp(c.stunde[0][0] + c.stunde[0][1] * w0(q), 0, 1), Ek = (k, z, q) => clamp(c.kurz[k][0] + c.kurz[k][1] * w0(z) + c.kurz[k][2] * q.sat + c.kurz[k][3] * w0(q), 0, 1);
      if (c.stunde[0]) for (let i = 0; i < r.length; i++) { const q = r[i]; if (q.sat === null || q.m[0] === null) continue; for (const k of KS) { const z = r[i + k]; if (!z || z.h !== q.h + k || z.o === null || z.m[0] === null || !c.kurz[k]) continue; const e = K[k] ||= {ohne: nS(), mit: nS(), zo: neu(), zm: neu()}, u = E0(z), v = Ek(k, z, q); addS(e.ohne, u, z.o); addS(e.mit, v, z.o); add(e.zo, u, z.o >= .5 ? 1 : 0); add(e.zm, v, z.o >= .5 ? 1 : 0); }
        // Chance für den Rest der laufenden Tageszeit, Kurzfrist-Wert zurückgerechnet auf den Modellanteil
        const rest = r.slice(i + 1).filter(z => z.seg === (r[i + 1]?.seg)); if (rest.length >= 1 && rest.every(z => z.o !== null && z.m[0] !== null) && c.chance[0]) { const y = mean(rest.map(z => z.o)) >= .5 ? 1 : 0, [ca, cb] = c.chance[0], [ha, hb] = c.stunde[0]; add(B.ohne, sig(ca + cb * mean(rest.map(w0))), y); const xe = mean(rest.map(z => { const k = z.h - q.h; return k <= 4 && c.kurz[k] ? clamp((Ek(k, z, q) - ha) / hb, 0, 1.2) : w0(z); })); add(B.mit, sig(ca + cb * xe), y); } }
    }
  }
  const fP = r => ({n: r.n, brier: r2(r.br / r.n, 4), erkannt: [r.h, r.h + r.m], fehlalarm: [r.fa, r.h + r.fa], stufen: r.bins.map(b => b[0] ? [Math.round(b[1] / b[0] * 100), Math.round(b[2] / b[0] * 100), b[0]] : null)}), fS = r => ({n: r.n, fehler_h: r2(r.ae / r.n), verzerrung_h: r2(r.b / r.n)});
  const m2 = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  const test = {chance: m2(P, p => m2(p, fP)), tagesstunden: m2(S, p => m2(p, fS)), kurz: m2(K, e => ({n: e.ohne.n, fehler_min: [r2(e.ohne.ae / e.ohne.n * 60, 1), r2(e.mit.ae / e.mit.n * 60, 1)], ohne: fP(e.zo), mit: fP(e.zm)})), kurz_tageszeit: m2(B, fP), lernort: takt > 1 && !mit ? m2(LO, fP) : undefined};
  // ---- endgültige Werte, nur eingeschaltet, wenn der Blindtest besser war ----
  const w = lerne(end + 1), rn = v => v.map(q => r2(q, 4));
  const werte = {...(mit ? {mix: Object.fromEntries(Object.entries(w.mix).map(([L, v]) => [L, rn(v)]))} : {}), chance: {}, stunde: {}, kurz: {}, aktiv: {chance: {}, stunde: {}, kurz: {}}};
  for (const L of LEADS) { if (!w.chance[L]) continue; werte.chance[L] = rn(w.chance[L]); werte.stunde[L] = rn(w.stunde[L]); werte.aktiv.chance[L] = test.chance[L].neu.brier < test.chance[L].bisher.brier; werte.aktiv.stunde[L] = test.tagesstunden[L].neu.fehler_h < test.tagesstunden[L].bisher.fehler_h; }
  for (const k of KS) if (w.kurz[k] && test.kurz[k]) { werte.kurz[k] = rn(w.kurz[k]); werte.aktiv.kurz[k] = test.kurz[k].fehler_min[1] < test.kurz[k].fehler_min[0] && test.kurz[k].mit.brier < test.kurz[k].ohne.brier; }
  werte.aktiv.kurz_tageszeit = test.kurz_tageszeit.mit.brier < test.kurz_tageszeit.ohne.brier;
  // ---- Satellit gegen Station ----
  const sat = {}; for (const x of st) { sat[x.name] = {takt_min: x.takt}; for (const [nm, key] of [['app_10min', 'sat'], ['stundenwert', 'std']]) { let n = 0, ae = 0, b = 0, h = 0, m = 0, fa = 0, cr = 0; for (const [d, r] of x.day) if (d >= T0) for (const q of r) { if (q.o === null || q.sat === null || q.std === null) continue; const v = q[key]; n++; ae += Math.abs(v - q.o); b += v - q.o; q.o >= .5 ? (v >= .5 ? h++ : m++) : (v >= .5 ? fa++ : cr++); } sat[x.name][nm] = {stunden: n, fehler_min: r2(ae / n * 60, 1), verzerrung_min: r2(b / n * 60, 1), erkannt: [h, h + m], falsch_sonne: [fa, fa + cr]}; } }
  // ---- Temperatur, Regen, Böen: Modelle im Vergleich (1 Tag im Voraus) ----
  const wx = {}; for (const [nm, tg] of [['7_tage', 7], ['28_tage', 28]]) { const R = [...IDS, 'mittel'].map(() => ({t: [0, 0], g: [0, 0], rh: [0, 0]})); for (const x of st) { x.wx.h.forEach((h, i) => { if (h <= (end - tg + 1) * 24) return; const o = x.obs.get(h); if (!o) return; for (const k of ['t', 'g']) { if (!nn(o[k])) continue; const v = x.wx[k].map(a => a?.[i]); v.forEach((q, j) => { if (nn(q)) { R[j][k][0] += Math.abs(q - o[k]); R[j][k][1]++; } }); const m = mean(v); if (nn(m)) { R.at(-1)[k][0] += Math.abs(m - o[k]); R.at(-1)[k][1]++; } } });
      for (let i = 0; i + 2 < x.wx.h.length; i += 3) { if (x.wx.h[i] <= (end - tg + 1) * 24) continue; const o = [0, 1, 2].map(z => x.obs.get(x.wx.h[i + z])?.pr); if (!o.every(nn)) continue; const y = o[0] + o[1] + o[2] >= RAIN_MM; const v = x.wx.pr.map(a => { const q = [0, 1, 2].map(z => a?.[i + z]); return q.every(nn) ? q[0] + q[1] + q[2] >= RAIN_MM : null; }); v.forEach((q, j) => { if (q !== null) { R[j].rh[1]++; if (q === y) R[j].rh[0]++; } }); const g = v.filter(q => q !== null); if (g.length) { R.at(-1).rh[1]++; if ((g.filter(Boolean).length / g.length >= .5) === y) R.at(-1).rh[0]++; } } }
    wx[nm] = Object.fromEntries([...IDS, 'mittel'].map((id, j) => [id, {temperatur_fehler: r2(R[j].t[0] / R[j].t[1], 2), boeen_fehler: r2(R[j].g[0] / R[j].g[1], 1), regen_treffer: r2(R[j].rh[0] / R[j].rh[1], 3)}])); }
  faelle.sort((a, b) => b.fehler - a.fehler); faelle.forEach(f => delete f.fehler);
  return {werte, bericht: {zeitraum_test: [iso(Math.max(T0, start + 25) * D), iso(end * D)], stationen: st.map(x => ({id: x.id, name: x.name, lat: x.lat, lon: x.lon})), test, wochen: m2(Wo, w2 => ({von: w2.von, bis: w2.bis, bisher: fP(w2.bisher), neu: fP(w2.neu)})), groesste_fehler_14_tage: faelle.slice(0, 15), satellit_gegen_station: sat, modelle_vergleich: wx}};
}

// Ist die Rechnung mit Strahlung insgesamt besser? Verglichen werden Tag 0–3 (Chance und Sonnenstunden) und die nächsten 1–4 Stunden
export function vergleich(a, b) {
  const m = (t, f) => { const v = f(t); return v.reduce((p, q) => p + q, 0) / v.length; }, L4 = [0, 1, 2, 3], K4 = [1, 2, 3, 4], F = {chance: t => L4.map(L => t.chance[L].neu.brier), stunden: t => L4.map(L => t.tagesstunden[L].neu.fehler_h), kurz: t => K4.map(k => t.kurz[k].fehler_min[1])};
  const o = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, [r2(m(a, f), 4), r2(m(b, f), 4)]])); return {an: Object.values(o).every(([x, y]) => y < x), ...o, je_tag: Object.fromEntries(L4.concat(5).map(L => [L, [a.chance[L].neu.brier, b.chance[L].neu.brier]]))};
}

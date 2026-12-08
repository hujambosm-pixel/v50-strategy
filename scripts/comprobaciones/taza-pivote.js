// scripts/comprobaciones/taza-pivote.js — §349: las condiciones «Taza con asa» y «Pivote episódico» (lib/condiciones/setups.js).
// 1) Cuentas a mano con velas inventadas. 2) Fichas del catálogo. 3) Los CASOS de cada setup con precios reales de la base local.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// Casos con precios reales. Taza: HTHT rompe el asa el 05/11 (borde 26/08, fondo 02/10); el 16/11 vuelve a romper pero a menos de 10
// velas de la anterior: no cuenta. USFD el 04/11 y otra vez el 24/11 (14 velas después); el 27/11, no (3 velas). Pivote: HAS el 20/10,
// VCEL el 05/11 y ONC el 05/11 (esta con un riesgo del 0,2 %: cerró en su mínimo); HTHT el 16/11, no.
const CASOS = [
  { c: 'tazaConAsa', s: 'HTHT', fecha: '2026-11-05', salta: true },
  { c: 'tazaConAsa', s: 'HTHT', fecha: '2026-11-16', salta: false },
  { c: 'tazaConAsa', s: 'USFD', fecha: '2026-11-04', salta: true },
  { c: 'tazaConAsa', s: 'USFD', fecha: '2026-11-24', salta: true },
  { c: 'tazaConAsa', s: 'USFD', fecha: '2026-11-27', salta: false },
  { c: 'pivoteEpisodico', s: 'HAS', fecha: '2026-10-20', salta: true },
  { c: 'pivoteEpisodico', s: 'VCEL', fecha: '2026-11-05', salta: true },
  { c: 'pivoteEpisodico', s: 'ONC', fecha: '2026-11-05', salta: true },
  { c: 'pivoteEpisodico', s: 'HTHT', fecha: '2026-11-16', salta: false },
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), S = require(R + '/lib/condiciones/setups.js'), T = require(R + '/lib/builder/tarjetas.js')
  const taza = K.CONDICIONES_NIVEL.tazaConAsa, piv = K.CONDICIONES_NIVEL.pivoteEpisodico
  const PT = (x = {}) => ({ momento: 'rompe', profMin: 12, profMax: 45, asaMin: 4, asaMax: 20, anchoAsa: 10, sma: 50, riesgo: 8, ...x })
  const PP = (x = {}) => ({ hueco: 3, volumen: 2.5, cerca: 2, ...x })
  const vela = (t, o, h, l, c, v = 1e6) => ({ date: new Date(Date.UTC(2024, 0, 1) + t * 864e5).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v })
  const cc = (t, c) => vela(t, c, c + 1, c - 1, c)

  // ── 1a · Taza a mano. 0–94: cierre 80. 95–99: 85, 88, 91, 94, 97. 100: el BORDE (máximo 100, cierre 99). 101–115: baja 2 por vela (cierre
  //   99 − 2 × (t − 100): 115 cierra a 69, mínimo 68 = el FONDO; caída 1 − 68 ÷ 100 = 32 %). 116–135: sube 1 por vela (135 cierra a 89, mínimo
  //   88). 136–141: el ASA (máximo 98, mínimo 92, cierre 95): 6 velas, ancho 6 ÷ 98 = 6,12 % (con la 135, el mínimo 88: 10,2 %, no vale);
  //   98 está a un 2 % del borde; 92 ≥ 68 + ½ × 32 = 84 (mitad alta); 15 velas bajando, 20 subiendo. 142: abre 96 y llega a 99 > 98 → ROMPE,
  //   entrada 98, stop 92, riesgo 6,12 %.
  const tz = (dia142 = [96, 99, 95, 98]) => {
    const v = []
    for (let t = 0; t < 95; t++) v.push(cc(t, 80))
    ;[85, 88, 91, 94, 97].forEach((c, k) => v.push(cc(95 + k, c)))
    v.push(vela(100, 98, 100, 98, 99))
    for (let t = 101; t <= 115; t++) v.push(cc(t, 99 - 2 * (t - 100)))
    for (let t = 116; t <= 135; t++) v.push(cc(t, 69 + (t - 115)))
    for (let t = 136; t <= 141; t++) v.push(vela(t, 95, 98, 92, 95))
    v.push(vela(142, ...dia142))
    return v
  }
  const v1 = tz(), d1 = S.detalleTaza(v1, PT())
  const x = d1.rompe[142]
  ok(x && x.n === 6 && x.techo === 98 && x.suelo === 92 && x.borde === 100 && x.fondo === 68 && x.iz === 100 && x.fo === 115 && r2(x.prof * 100) === 32 && x.entrada === 98 && r2(x.riesgo * 100) === 6.12,
    `rompe en 142: asa de 6 velas 92–98, borde 100 (vela 100), fondo 68 (vela 115), caída 32 %, entrada 98, riesgo 6,12 % (${JSON.stringify(x && { n: x.n, techo: x.techo, suelo: x.suelo, iz: x.iz, fo: x.fo })})`)
  const s1 = taza.serie(v1, PT())
  ok(s1[142] === true && s1.slice(0, 142).every(z => z !== true), 'la ruptura salta en 142 y en ninguna antes')
  const f1 = taza.serie(v1, PT({ momento: 'formada' }))
  ok(f1[141] === true && f1[139] === true && f1[138] === false, 'formada en 139 (asa de 4 velas, 136–139) y 141; en 138 no (3 velas: menos de 4)')
  ok(taza.serie(v1, PT({ profMin: 35 }))[142] === false && taza.serie(v1, PT({ profMax: 30 }))[142] === false, 'con caída de la taza «como poco 35 %» o «como mucho 30 %», la de 32 % no vale')
  ok(taza.serie(v1, PT({ anchoAsa: 6 }))[142] === false && taza.serie(v1, PT({ anchoAsa: 6.2 }))[142] === true, 'asa de 6,12 %: no con «ancho ≤ 6 %», sí con 6,2 %')
  const v2 = tz([98.5, 99, 95, 98])
  const d2 = S.detalleTaza(v2, PT())
  ok(d2.serieR[142] === true && d2.rompe[142].entrada === 98.5 && d2.rompe[142].hueco === true && r2(d2.rompe[142].riesgo * 100) === 6.6 && taza.serie(v2, PT({ riesgo: 6.5 }))[142] === false,
    'abre a 98,5 (hueco): entrada 98,5, riesgo 6,5 ÷ 98,5 = 6,6 %; con «riesgo ≤ 6,5 %», no')
  ok(taza.serie(tz([96, 97.9, 95, 97]), PT())[142] === false, 'si el máximo no pasa de 98 (97,9), no rompe')

  // ── 1b · Pivote a mano. 0–59: cierre 100 (máximo 101), volumen 1 millón. 60: abre 104 (hueco 4 %), máximo 110, mínimo 103, cierra 109 con
  //   3 millones (3 veces la media). Máximo de 52 semanas 101: 109 ≥ 101 × 0,98. Salta: entrada 109, stop 103, riesgo 6 ÷ 109 = 5,5 %.
  const pv = (o = 104, vol = 3e6) => { const v = []; for (let t = 0; t < 60; t++) v.push(cc(t, 100)); v.push(vela(60, o, 110, 103, 109, vol)); return v }
  const vp = pv(), dp = S.detallePivote(vp, PP())
  ok(dp.serie[60] === true && r2(dp.salta[60].hueco * 100) === 4 && dp.salta[60].volRel === 3 && dp.salta[60].entrada === 109 && dp.salta[60].stop === 103 && r2(dp.salta[60].riesgo * 100) === 5.5,
    `salta en 60: hueco 4 %, volumen ×3, entrada 109, stop 103, riesgo 5,5 % (${JSON.stringify(dp.salta[60])})`)
  ok(piv.serie(pv(102.5), PP())[60] === false && piv.serie(vp, PP({ hueco: 5 }))[60] === false, 'hueco del 2,5 %: no; con «al menos 5 %», el de 4 % tampoco')
  ok(piv.serie(pv(104, 2e6), PP())[60] === false && piv.serie(pv(104, 2e6), PP({ volumen: 2 }))[60] === true, 'volumen ×2: no con 2,5; sí con 2')
  ok(piv.serie(vp, PP())[59] === null, 'antes de la vela 60, sin dato')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.tazaConAsa?.grupo === 'rupturas' && F.FICHAS.pivoteEpisodico?.grupo === 'rupturas' && rup.includes('tazaConAsa') && rup.includes('pivoteEpisodico'), 'las dos con su ficha en «Rupturas»')
  ok(taza.valida(PT()).length === 0 && taza.valida(PT({ asaMin: 30 })).length > 0 && taza.valida(PT({ profMin: 50 })).length > 0, 'valida la taza: asa 30 a 20 no; caída 50 a 45 no')
  ok(piv.valida(PP()).length === 0, 'valida el pivote')
  ok(taza.calentamiento(PT()) === 191 && piv.calentamiento(PP()) === 253, `calentamiento: taza 191 (borde a 160 velas + pico + asa), pivote 253 (${taza.calentamiento(PT())}, ${piv.calentamiento(PP())})`)
  ok(taza.frase(PT()).startsWith('rompe por arriba el asa de una taza con asa') && piv.frase(PP()).startsWith('abre con un hueco de al menos un 3 %'), `frases: «${taza.frase(PT())}» · «${piv.frase(PP())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const caso of CASOS) {
    const filas = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${caso.s}' and fecha >= '2024-01-01' and fecha <= '${caso.fecha}' order by fecha`)
    const i = filas.length - 1
    if (i < 0 || filas[i].date !== caso.fecha) { ok(false, `${caso.s} ${caso.fecha}: no hay vela de ese día en la base`); continue }
    const x = caso.c === 'tazaConAsa' ? S.detalleTaza(filas, PT()).rompe[i] : S.detallePivote(filas, PP()).salta[i]
    const txt = x ? `entrada ${r2(x.entrada)}, stop ${r2(x.suelo ?? x.stop)}, riesgo ${r2(x.riesgo * 100)} %` : 'no salta'
    ok(!!x === caso.salta, `${caso.c === 'tazaConAsa' ? 'Taza' : 'Pivote'} · ${caso.s} ${caso.fecha}: ${caso.salta ? 'debe saltar' : 'no debe saltar'} → ${txt}`)
  }
  console.log(fallos ? `taza-pivote: ${fallos} fallo(s)` : 'taza-pivote: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

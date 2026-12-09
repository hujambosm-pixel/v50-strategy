// scripts/comprobaciones/oportunidades.js — §351: el cálculo de la pestaña «Oportunidades» del screener (lib/screener/oportunidades.js)
// y su ruta (pages/api/screener-oportunidades.js). 1) Cuentas a mano con velas inventadas. 2) La ruta con un lector de velas falso.
// 3) Los casos REALES de los setups (base de datos local), cortando los precios en esa fecha. Termina en 0 si todo va bien.
//
// 1a · BASE. 0–69: [90, 91, 89, 90], volumen 1 millón. 70–79: la CAJA [104, 108, 100, 107] (10 velas; ancho 8 ÷ 108 = 7,41 %; con la
//   vela 69 dentro, 89–108 = 17,6 %: no vale). Máximo de 52 semanas = 108. SMA 50 al cierre de 79: (40 × 90 + 10 × 107) ÷ 50 = 93,4 < 107.
//   Cortando en la 79: «A punto», orden 108, stop 100, riesgo 7,41 %, caja de 10 velas (desde la 70 hasta la 79).
//   80: [107,5; 110; 106; 109] → «Han roto hoy»: entrada 108 (abre por debajo), stop 100, riesgo 7,41 %, sin hueco. Ese día ya no
//   está formada (con la 80 dentro, 100–110 = 9,1 %).
//   80 abriendo a 109 (hueco): entrada 109, riesgo 9 ÷ 109 = 8,26 % > 8 % → nada.
// 1b · OPA. 0–69: cierre 40. 70–79: [49,8; 50; 49,6; 49,8]. Riesgo 0,4 ÷ 50 = 0,8 % < 3 % → «A punto», pero quitada por riesgo.
// 1c · ORDEN. Fuerza relativa 90 / 95 / sin dato y riesgos: 95 primero; con 90, el de menos riesgo; sin dato, al final.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// Casos reales (los de base-ajustada.js y taza-pivote.js): el día de la ruptura sale en «Han roto hoy» y, en la base, el día de antes
// en «A punto». HTHT 16/11 (segunda ruptura en 6 velas) no sale.
const CASOS = [
  { s: 'VCEL', fecha: '2026-11-24', setup: 'base' },
  { s: 'HTHT', fecha: '2026-11-06', setup: 'base' },
  { s: 'USFD', fecha: '2026-11-27', setup: 'base' },
  { s: 'ONC', fecha: '2026-11-27', setup: 'base' },
  { s: 'HTHT', fecha: '2026-11-05', setup: 'taza' },
  { s: 'USFD', fecha: '2026-11-04', setup: 'taza' },
  { s: 'HAS', fecha: '2026-10-20', setup: 'pivote' },
  { s: 'VCEL', fecha: '2026-11-05', setup: 'pivote' },
  { s: 'HTHT', fecha: '2026-11-16', setup: 'base', no: true },
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const O = require(R + '/lib/screener/oportunidades.js'), A = require(R + '/pages/api/screener-oportunidades.js')
  const vela = (t, o, h, l, c, v = 1e6) => ({ date: new Date(Date.UTC(2024, 0, 1) + t * 864e5).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v })
  const base = (dia80) => {
    const v = []
    for (let t = 0; t < 70; t++) v.push(vela(t, 90, 91, 89, 90))
    for (let t = 70; t < 80; t++) v.push(vela(t, 104, 108, 100, 107))
    if (dia80) v.push(vela(80, ...dia80))
    return v
  }

  // ── 1a ──
  const a = O.oportunidadesDe(base())
  const f = a.oportunidades.find(x => x.setup === 'base' && x.lista === 'aPunto')
  ok(a.ultima === base()[79].date && f && f.entrada === 108 && f.stop === 100 && r2(f.riesgo * 100) === 7.41 && f.quitado === null
    && f.caja.n === 10 && f.caja.desde === base()[70].date && f.caja.hasta === base()[79].date,
    `cortando en la 79: «A punto», orden 108, stop 100, riesgo 7,41 %, caja de 10 velas (${JSON.stringify(f)})`)
  ok(!a.oportunidades.some(x => x.lista === 'rompe'), 'en la 79, nada en «Han roto hoy»')
  const b = O.oportunidadesDe(base([107.5, 110, 106, 109]))
  const r = b.oportunidades.find(x => x.setup === 'base' && x.lista === 'rompe')
  ok(r && r.entrada === 108 && r.stop === 100 && r2(r.riesgo * 100) === 7.41 && r.hueco === false && r.volRel === 1 && r.caja.hasta === base()[79].date,
    `la 80 rompe: entrada 108, stop 100, riesgo 7,41 %, sin hueco, volumen ×1, caja hasta la 79 (${JSON.stringify(r)})`)
  ok(!b.oportunidades.some(x => x.setup === 'base' && x.lista === 'aPunto'), 'en la 80 la base ya no está formada (100–110 = 9,1 %)')
  ok(O.oportunidadesDe(base([109, 110, 106, 109])).oportunidades.length === 0, 'abriendo a 109: riesgo 8,26 % > 8 % → nada')

  // 1a bis · TAZA (la de taza-pivote.js): rompe en la 142 y esa vela forma además un asa nueva (92–99): no sale también «A punto».
  const cc = (t, c) => vela(t, c, c + 1, c - 1, c)
  const tz = []
  for (let t = 0; t < 95; t++) tz.push(cc(t, 80))
  ;[85, 88, 91, 94, 97].forEach((c, k) => tz.push(cc(95 + k, c)))
  tz.push(vela(100, 98, 100, 98, 99))
  for (let t = 101; t <= 115; t++) tz.push(cc(t, 99 - 2 * (t - 100)))
  for (let t = 116; t <= 135; t++) tz.push(cc(t, 69 + (t - 115)))
  for (let t = 136; t <= 141; t++) tz.push(vela(t, 95, 98, 92, 95))
  const S = require(R + '/lib/condiciones/setups.js')
  tz.push(vela(142, 96, 99, 95, 98))
  const ot = O.oportunidadesDe(tz).oportunidades.filter(x => x.setup === 'taza')
  ok(S.detalleTaza(tz, {}).formada[142] && ot.length === 1 && ot[0].lista === 'rompe' && ot[0].entrada === 98 && ot[0].caja.n === 6 && ot[0].taza.borde === 100 && ot[0].taza.fondo === 68,
    `taza: en la 142 rompe (entrada 98, asa de 6, borde 100, fondo 68) y, aunque se forma otra asa, no sale también «A punto» (${ot.map(x => x.lista)})`)
  const ot1 = O.oportunidadesDe(tz.slice(0, 142)).oportunidades.filter(x => x.setup === 'taza')
  ok(ot1.length === 1 && ot1[0].lista === 'aPunto' && ot1[0].entrada === 98 && ot1[0].stop === 92, 'taza: el día antes, «A punto» con orden 98 y stop 92')

  // 1a ter · VOLUMEN (§354). Con volumen constante de 1 millón: la caja ×1 de lo normal; el día 80 con 1,8 millones → ruptura ×1,8.
  //   Caja con 600.000 de media (50 anteriores a 1 millón) → sequía 0,6. U/D: 60 velas que alternan (impares suben con 2 millones, pares
  //   bajan con 1 millón): en las 50 hasta la 59 hay 25 de cada → 50 ÷ 25 = 2.
  const b80 = base([107.5, 110, 106, 109]); b80[80].volume = 1.8e6
  const rv = O.oportunidadesDe(b80).oportunidades.find(x => x.setup === 'base' && x.lista === 'rompe')
  ok(rv && Math.abs(rv.vol.ruptura - 1.8) < 1e-12 && Math.abs(rv.vol.sequia - 1) < 1e-12 && rv.vol.ud === null && O.pasaVolumen(rv) && !O.pasaVolumen({ ...rv, vol: { ruptura: 1.2 } }), `volumen de la ruptura ×1,8 y caja ×1; sin días que bajan, U/D sin dato; pasa «≥ ×1,5» (${JSON.stringify(rv && rv.vol)})`)
  const seca = base(); for (let t = 70; t < 80; t++) seca[t].volume = 6e5
  const sv = O.oportunidadesDe(seca).oportunidades.find(x => x.setup === 'base' && x.lista === 'aPunto')
  ok(sv && Math.abs(sv.vol.sequia - 0.6) < 1e-12 && sv.vol.ruptura === null && O.pasaVolumen(sv), `caja seca: ×0,6; en «A punto» no hay ruptura y pasa siempre (${JSON.stringify(sv && sv.vol)})`)
  const alt = Array.from({ length: 60 }, (_, k) => vela(k, 100, 102, 99, k % 2 ? 101 : 100, k % 2 ? 2e6 : 1e6))
  ok(O.volumenDe(alt, 59).ud === 2 && O.volumenDe(alt, 30).ud === null, 'U/D = 50 millones ÷ 25 millones = 2; con menos de 50 velas detrás, sin dato')

  // ── 1b ──
  const opa = []
  for (let t = 0; t < 70; t++) opa.push(vela(t, 40, 40.5, 39.5, 40))
  for (let t = 70; t < 80; t++) opa.push(vela(t, 49.8, 50, 49.6, 49.8))
  const q = O.oportunidadesDe(opa).oportunidades.find(x => x.setup === 'base')
  ok(q && q.lista === 'aPunto' && r2(q.riesgo * 100) === 0.8 && q.quitado === 'riesgo' && O.MOTIVOS.riesgo.includes('3 %'), `OPA: riesgo 0,8 % → quitada por riesgo (${q && q.quitado})`)
  ok(O.oportunidadesDe([]) === null && O.oportunidadesDe(base().slice(0, 50)).oportunidades.length === 0, 'sin velas: null; con 50 velas (menos de 60): nada')

  // ── 1c ──
  const ord = O.ordenaOportunidades([{ simbolo: 'A', frPct: 90, riesgo: 0.06 }, { simbolo: 'B', frPct: null, riesgo: 0.01 }, { simbolo: 'C', frPct: 95, riesgo: 0.07 }, { simbolo: 'D', frPct: 90, riesgo: 0.04 }])
  ok(ord.map(x => x.simbolo).join('') === 'CDAB', `orden: fuerza relativa y luego riesgo (${ord.map(x => x.simbolo).join('')})`)

  // ── 2 · La ruta ──
  ok(A.simbolosValidos(['AAPL', '^GSPC']) && !A.simbolosValidos([]) && !A.simbolosValidos(new Array(11).fill('A')) && !A.simbolosValidos(['a b']), 'símbolos: de 1 a 10 válidos')
  const u = await A.unSimbolo('XX', 'jwt', async () => base([107.5, 110, 106, 109]))
  ok(u.simbolo === 'XX' && u.ultima === base([1, 1, 1, 1])[80].date && u.oportunidades.length === b.oportunidades.length, 'unSimbolo con un lector falso: lo mismo que oportunidadesDe')
  const vacio = await A.unSimbolo('YY', 'jwt', async () => [])
  ok(vacio.oportunidades === null && vacio.error === 'sin velas', 'sin velas: error «sin velas»')

  // §360 · Filtros por patrón, a mano. Base que rompe: volumen ×1,2, dentro ×0,8, riesgo 8 ÷ 108 = 7,4 %; SPY −2 % bajo su EMA 200,
  // fuerza relativa 65, a un 12 % del máximo. Con los seis encendidos (×1,5 · dentro ×1 · mercado · 70 · de 3 a 7 % · 10 %) se quita por
  // volumen, mercado, fuerza relativa, riesgo y máximos; el volumen seco (0,8 ≤ 1) pasa.
  const FB = { base: { vol: { on: true, v: 1.5 }, seca: { on: true, v: 1 }, merc: { on: true }, fr: { on: true, v: 70 }, ries: { on: true, a: 3, b: 7 }, cerca: { on: true, v: 10 } } }
  const oB = { setup: 'base', lista: 'rompe', riesgo: 8 / 108, vol: { ruptura: 1.2, sequia: 0.8 } }, cx = { mercado: -2, frPct: 65, dist52: 12 }
  const mB = O.motivosFiltro(oB, FB, cx)
  ok(mB.map(x => x.k).join() === 'vol,merc,fr,ries,cerca' && mB[0].texto === 'volumen al romper ×1,2 (pides ×1,5 o más)' && mB[3].texto === 'riesgo 7,4 % (pides de 3 a 7 %)' && mB[1].texto === 'mercado en contra (SPY 2,0 % bajo su EMA 200)', `filtros a mano: 5 motivos (${mB.map(x => x.texto).join(' | ')})`)
  ok(O.motivosFiltro({ ...oB, lista: 'aPunto', vol: { ruptura: null, sequia: 0.8 } }, FB, cx).map(x => x.k).join() === 'merc,fr,ries,cerca', '«A punto»: el volumen al romper no se le aplica')
  ok(O.motivosFiltro(oB, FB, { mercado: 3, frPct: 80, dist52: 5 }).map(x => x.k).join() === 'vol,ries' && O.motivosFiltro({ ...oB, vol: { ruptura: 1.5, sequia: 0.8 }, riesgo: 0.05 }, FB, { mercado: 3, frPct: 80, dist52: 5 }).length === 0, 'con mercado, fuerza y máximos a favor, solo volumen y riesgo; con ×1,5 y 5 %, pasa')
  ok(O.motivosFiltro({ setup: 'pivote', lista: 'rompe', riesgo: 0.05, vol: { ruptura: 1 } }, { pivote: FB.base }, { mercado: 3, frPct: 80, dist52: 5 }).length === 0 && O.motivosFiltro(oB, { taza: FB.base }, cx).length === 0, 'el pivote no tiene filtros de volumen; los filtros de un patrón no tocan a otro')
  ok(O.motivosFiltro({ ...oB, vol: {} }, { base: { seca: { on: true } } }, {})[0].texto === 'volumen dentro sin dato' && O.motivosFiltro(oB, { base: { merc: { on: true } } }, {})[0].texto === 'sin dato del SPY', 'un dato que falta no pasa y lo dice')
  ok(O.normalizaFiltrosOpor(null) === null && O.normalizaFiltrosOpor({ base: { vol: { on: false } } }) === null && O.normalizaFiltrosOpor({ base: { vol: { on: true } } })?.bandera?.vol?.v === 1.5 && O.normalizaFiltrosOpor({ base: { vol: { v: 2 } } })?.base.vol.v === 2, 'en la vista: null si todo apagado y por defecto; si no, los cuatro patrones completos')
  ok(O.recomendadosOpor('bandera').vol.on && O.recomendadosOpor('bandera').merc.on && O.recomendadosOpor('bandera').fr.v === 70 && !O.recomendadosOpor('pivote').vol.on && O.cuantosFiltrosOpor({ pivote: O.recomendadosOpor('pivote') }, 'pivote') === 2, 'recomendados: volumen ×1,5, mercado y fuerza ≥ 70 (sin volumen en el pivote)')

  // ── 3 · Casos con precios reales ──
  const sql = async (qq) => { const x = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: qq }) }); if (!x.ok) throw new Error('base: ' + x.status); return x.json() }
  for (const caso of CASOS) {
    const filas = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${caso.s}' and fecha >= '2021-01-01' and fecha <= '${caso.fecha}' order by fecha`)
    if (!filas.length || filas[filas.length - 1].date !== caso.fecha) { ok(false, `${caso.s} ${caso.fecha}: no hay vela de ese día en la base`); continue }
    const hoy = O.oportunidadesDe(filas).oportunidades.find(x => x.setup === caso.setup && x.lista === 'rompe')
    if (caso.no) { ok(!hoy, `${caso.s} ${caso.fecha}: ${caso.setup} NO sale en «Han roto hoy» (segunda ruptura en menos de 10 velas)`); continue }
    ok(!!hoy && hoy.riesgo <= 0.08 + 1e-12 && hoy.stop < hoy.entrada, `${caso.s} ${caso.fecha}: ${O.SETUPS[caso.setup]} en «Han roto hoy» (entrada ${hoy && r2(hoy.entrada)}, stop ${hoy && r2(hoy.stop)}, riesgo ${hoy && r2(hoy.riesgo * 100)} %${hoy?.quitado ? ', quitada' : ''})`)
    if (caso.setup === 'base') {
      const ayer = O.oportunidadesDe(filas.slice(0, -1)).oportunidades.find(x => x.setup === 'base' && x.lista === 'aPunto')
      ok(!!ayer && Math.abs(ayer.entrada - hoy.caja.techo) < 1e-9 && Math.abs(ayer.stop - hoy.stop) < 1e-9, `${caso.s} el día antes (${filas[filas.length - 2].date}): en «A punto» con la misma caja (orden ${ayer && r2(ayer.entrada)}, stop ${ayer && r2(ayer.stop)})`)
    }
  }

  console.log(fallos ? `oportunidades: ${fallos} FALLOS` : 'oportunidades: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

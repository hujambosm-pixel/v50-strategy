// scripts/comprobaciones/retroceso.js — §382: la condición «Rompe el retroceso» (lib/condiciones/retroceso.js) y su fila en
// «Oportunidades». 1) Cuentas a mano con velas inventadas. 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base local (los
// que Sergi dio por buenos el 11/12: TGT el 25/03/2026 y CRL el 23/09/2026).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

const CASOS = [
  { s: 'TGT', fecha: '2026-03-25', salta: true },
  { s: 'CRL', fecha: '2026-09-23', salta: true },
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/condiciones/retroceso.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js'), I = require(R + '/lib/condiciones/indicadores.js'), A = require(R + '/lib/alertas/patrones.js')
  const cond = K.CONDICIONES_NIVEL.rompeRetroceso
  const P = (x = {}) => ({ momento: 'rompe', retMin: 8, retMax: 25, velasMin: 8, cerca: 3, riesgo: 12, volumen: 0, ...x })
  const vela = (t, o, h, l, c, v = 1e6) => ({ date: new Date(Date.UTC(2024, 0, 1) + t * 864e5).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v })

  // ── 1 · A mano. 0–219: sube en línea recta de 55 a 90; 220–279: de 90 a 119,6 (deprisa: la EMA 50 queda unos 10 por debajo).
  //   Cada vela: apertura = cierre − 0,2, máximo = cierre + 0,3, mínimo = cierre − 0,5 (máximos siempre crecientes: ningún swing).
  //   280: el TECHO (máximo 120,5, cierre 119,6). 281–290: baja 1,10 por vela (cierre 119,6 − 1,1 k; máximo = cierre + 1; mínimo = cierre
  //   − 0,4, y − 0,6 la última): el mínimo del retroceso es 108,00 en la vela 290 (10 velas después del techo): 1 − 108 ÷ 120,5 = 10,37 %.
  //   291–294: rebota hasta un máximo más bajo de 115,5 (la vela 294, Q: un máximo de swing más bajo que el techo). 295–297 aflojan
  //   (máximos 114,6 · 113,4 · 112,6). LÍNEA: de Q (115,5) apoyada en el máximo de la vela 296 (113,4): baja 1,05 por vela y en la 298 está en
  //   115,5 − 4 × 1,05 = 111,30 (con la 297, 111,63: la más baja es la de la 296). 298: abre 111,5 y cierra VERDE a 114,8 > 111,30, con
  //   máximo 115,2 y mínimo 111,2: la SEÑAL. Orden en 115,20, stop 111,20. 299: abre 115 y llega a 116,5 → ROMPE, entrada 115,20,
  //   riesgo (115,2 − 111,2) ÷ 115,2 = 3,47 %.
  const recta = (t) => t < 220 ? 55 + 35 * t / 220 : 90 + 29.6 * (t - 220) / 59
  const hace = ({ d = 0, d299 = [115.0, 116.5, 114.6, 116.2, 1e6], d300 = null } = {}) => {
    const v = []
    for (let t = 0; t < 280; t++) { const c = r2(recta(t)); v.push(vela(t, r2(c - 0.2), r2(c + 0.3), r2(c - 0.5), c)) }
    v.push(vela(280, 119.2, 120.5, 118.8, 119.6))
    const h = (t, o, hi, lo, cl) => v.push(vela(t, r2(o - d), r2(hi - d), r2(lo - d), r2(cl - d)))
    for (let k = 1; k <= 10; k++) { const cl = 119.6 - 1.1 * k; h(280 + k, cl + 0.7, cl + 1, cl - (k === 10 ? 0.6 : 0.4), cl) }
    h(291, 108.7, 110.0, 108.3, 109.6); h(292, 109.6, 111.4, 109.2, 111.0); h(293, 111.0, 113.6, 110.6, 113.2)
    h(294, 113.2, 115.5, 112.6, 114.4); h(295, 114.4, 114.6, 112.8, 113.1); h(296, 113.1, 113.4, 111.6, 111.9)
    h(297, 111.9, 112.6, 110.5, 111.4); h(298, 111.5, 115.2, 111.2, 114.8)
    v.push(vela(299, ...d299))
    if (d300) v.push(vela(300, ...d300))
    return v
  }
  const v1 = hace(), d1 = N.detalleRetroceso(v1, P()), e50 = I.media(v1, 'EMA', 50)
  const s = d1.senal[298], x = d1.rompe[299]
  ok(s && s.P === 280 && s.Q === 294 && s.j === 296 && s.iLow === 290 && s.suelo === 108 && r2(s.linea) === 111.3 && r2(s.ret * 100) === 10.37,
    `señal en 298: techo en 280, Q en 294 apoyada en 296, línea 111,30, mínimo del retroceso 108,00 en la vela 290 (−10,37 %) (${JSON.stringify(s && { P: s.P, Q: s.Q, j: s.j, linea: r2(s.linea), ret: r2(s.ret * 100) })})`)
  ok(s && e50[298] < s.linea, `la línea (111,30) está sobre la EMA 50 (${r2(e50[298])})`)
  ok(x && x.entrada === 115.2 && x.stop === 111.2 && r2(x.riesgo * 100) === 3.47 && x.hueco === false && x.espera === 1, `rompe en 299: entrada 115,20, stop 111,20 (el mínimo de la vela de la señal), riesgo 3,47 % (${JSON.stringify(x && { entrada: x.entrada, stop: x.stop, riesgo: r2(x.riesgo * 100) })})`)
  const sr = cond.serie(v1, P()), sf = cond.serie(v1, P({ momento: 'formada' }))
  ok(sr[299] === true && sr.slice(0, 299).every(z => z !== true), 'la ruptura salta en 299 y en ninguna antes')
  ok(sf[298] === true && sf[299] === false && sf.slice(0, 298).every(z => z !== true), '«señal dada, orden puesta» solo en 298 (en 299 ya ha saltado)')
  ok(sr[200] === null && sr[260] === false, 'antes de la vela 252, sin dato; después, true o false')
  ok(cond.serie(v1, P({ velasMin: 11 }))[299] === false && cond.serie(v1, P({ retMin: 11 }))[299] === false && cond.serie(v1, P({ retMax: 10 }))[299] === false,
    'con 11 velas del techo al mínimo como poco, un retroceso del 11 % como poco o del 10 % como mucho, no')
  ok(cond.serie(v1, P({ riesgo: 3.4 }))[299] === false && cond.serie(v1, P({ riesgo: 3.5 }))[299] === true, 'riesgo 3,47 %: no con «≤ 3,4 %», sí con 3,5 %')
  const x2 = N.detalleRetroceso(hace({ d299: [115.6, 116.5, 115.4, 116.2, 1e6] }), P()).rompe[299]
  ok(x2 && x2.entrada === 115.6 && x2.hueco === true && r2(x2.riesgo * 100) === 3.81, 'abre a 115,60, por encima de la orden: entrada 115,60, riesgo 4,40 ÷ 115,60 = 3,81 %')
  ok(cond.serie(hace({ d299: [114.0, 115.2, 113.5, 114.5, 1e6] }), P())[299] === false, 'si el máximo llega justo a 115,20, la orden no salta')
  const v3 = hace({ d299: [113.0, 113.5, 107.5, 108.2, 1e6], d300: [109, 117, 108.5, 116, 1e6] })
  ok(cond.serie(v3, P())[300] === false && cond.serie(v3, P({ momento: 'formada' }))[299] === false, 'si pierde el mínimo del retroceso (107,50 < 108) la orden se cancela: al día siguiente llega a 117 y no entra')
  const v4 = hace({ d299: [115.0, 116.5, 114.6, 116.2, 2e6] })
  ok(cond.serie(v4, P({ volumen: 2.5 }))[299] === false && cond.serie(v4, P({ volumen: 2 }))[299] === true && cond.serie(v1, P({ volumen: 2 }))[299] === false, 'con 2 millones (×2 la media de 50): no con «volumen ≥ 2,5», sí con 2; con 1 millón y «≥ 2», no')
  const v5 = hace({ d: 6, d299: [109, 110.5, 108.6, 110.2, 1e6] }), d5 = N.detalleRetroceso(v5, P())
  ok(!d5.senal[298] && v5[298].close > v5[298].open, 'todo el retroceso 6 más abajo: la vela 298 sigue verde sobre la línea, pero la línea queda bajo la EMA 50: sin señal (regla de Sergi)')

  // ── 1b · En «Oportunidades» y en las alertas
  const ap = O.oportunidadesDe(v1.slice(0, 299)).oportunidades.filter(o => o.setup === 'retroceso'), hoy = O.oportunidadesDe(v1).oportunidades.filter(o => o.setup === 'retroceso')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && ap[0].entrada === 115.2 && ap[0].stop === 111.2 && ap[0].retroceso.fechaSenal === v1[298].date && ap[0].retroceso.haceVelas === 0,
    '«Oportunidades», la vela de la señal: «A punto», orden en 115,20, stop 111,20')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].retroceso.fechaTecho === v1[280].date && hoy[0].retroceso.fechaSuelo === v1[290].date && hoy[0].retroceso.fechaQ === v1[294].date
    && r2(hoy[0].retroceso.q) === 115.5 && r2(hoy[0].retroceso.linea) === 111.3 && hoy[0].retroceso.haceVelas === 1,
    '«Oportunidades», el día 299: «Han roto hoy», con el techo (280), el mínimo (290) y la línea de 115,50 (294) a 111,30 (298) para dibujar')
  ok(A.claveFila(ap[0]) === A.claveFila(hoy[0]) && A.claveFila(hoy[0]) === `retroceso|${v1[298].date}`, 'alertas: la víspera y el día que salta son la misma señal (misma clave)')
  { const bajo = O.oportunidadesDe(hace({ d299: [115.0, 116.5, 114.6, 116.2, 1e6] }).map((b, i) => i === 298 ? { ...b, low: 112.0 } : b)).oportunidades.find(o => o.setup === 'retroceso')
    ok(bajo && r2(bajo.riesgo * 100) === 2.78 && bajo.quitado === null, 'con el mínimo de la señal en 112 (riesgo 3,20 ÷ 115,20 = 2,78 %) no se quita como «posible OPA»: aquí el stop es el de una vela') }
  ok(O.filtroValeEn('retroceso', 'seca') === false && O.filtroValeEn('retroceso', 'vol') === true, 'filtros ⚙: sin «volumen seco dentro» (no hay caja); con «volumen al romper»')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.rompeRetroceso?.grupo === 'rupturas' && rup.includes('rompeRetroceso'), 'con su ficha en «Rupturas»')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ retMin: 30 })).length > 0, 'valida: un retroceso de 30 a 25 % no')
  ok(cond.calentamiento(P()) === 601, `calentamiento 601 (la EMA 200 × 3) (${cond.calentamiento(P())})`)
  ok(cond.frase(P()).startsWith('salta la orden en el máximo de la vela de la señal') && cond.frase(P({ momento: 'formada' })).startsWith('da la señal de un retroceso'), `frase: «${cond.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const caso of CASOS) {
    const filas = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${caso.s}' and fecha >= '2022-01-01' and fecha <= '${caso.fecha}' order by fecha`)
    const i = filas.length - 1
    if (i < 0 || filas[i].date !== caso.fecha) { ok(false, `${caso.s} ${caso.fecha}: no hay vela de ese día en la base`); continue }
    const y = N.detalleRetroceso(filas, P()).rompe[i]
    ok(!!y === caso.salta, `Retroceso · ${caso.s} ${caso.fecha}: ${caso.salta ? 'debe saltar' : 'no debe saltar'} → ${y ? `entrada ${r2(y.entrada)}, stop ${r2(y.stop)}, riesgo ${r2(y.riesgo * 100)} %` : 'no salta'}`)
  }
  console.log(fallos ? `retroceso: ${fallos} fallo(s)` : 'retroceso: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

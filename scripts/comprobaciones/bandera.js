// scripts/comprobaciones/bandera.js — §359: la condición «Bandera alcista» (lib/condiciones/bandera.js) y su fila en «Oportunidades».
// 1) Cuentas a mano con velas inventadas. 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base local (los que Sergi da
// por buenos: de momento, RCL el 16/10/2026).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

const CASOS = [
  { s: 'RCL', fecha: '2026-10-16', salta: true },
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), B = require(R + '/lib/condiciones/bandera.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js')
  const band = K.CONDICIONES_NIVEL.banderaAlcista
  const P = (x = {}) => ({ momento: 'rompe', mastil: 20, mastilVelas: 15, banderaMin: 7, banderaMax: 20, ema: 50, riesgo: 8, volumen: 0, ...x })
  const vela = (t, o, h, l, c, v = 1e6) => ({ date: new Date(Date.UTC(2024, 0, 1) + t * 864e5).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v })

  // ── 1 · A mano. 0–59: quieto en 80 (mínimo 80, máximo 80,5). 60–69: el MÁSTIL sube 2 por vela (cierre 81 … 99; mínimo 1 por debajo, máximo 0,5 por encima). 70: el PICO (máximo
  //   100). 71–78: la BANDERA (k = 0 … 7): línea de arriba 100 − 0,30 × (k + 1) (el pico es k = −1) y la de abajo, paralela, 94,70 − 0,30 × k;
  //   las velas pares tocan justo la de arriba (mínimo 2,5 por debajo) y las impares justo la de abajo (máximo 2,5 por encima). Mástil: de 80
  //   a 100, +25 %; la bandera baja hasta 92,60 (k = 7): devuelve 7,4 ÷ 20 = 37 %; canal de 5 de alto (≤ 10, la mitad del mástil). 79: abre
  //   96,80 y llega a 98,50; la línea está en 100 − 0,30 × 9 = 97,30 → ROMPE, entrada 97,30, stop 92,60, riesgo 4,70 ÷ 97,30 = 4,83 %.
  const arriba = (k) => 100 - 0.3 * (k + 1), abajo = (k) => 94.7 - 0.3 * k
  const bd = (dia79 = [96.8, 98.5, 96, 98.2, 1e6]) => {
    const v = []
    for (let t = 0; t < 60; t++) v.push(vela(t, 80, 80.5, 80, 80))
    for (let t = 60; t < 70; t++) { const c = 81 + 2 * (t - 60); v.push(vela(t, c - 1, c + 0.5, c - 1, c)) }
    v.push(vela(70, 99, 100, 98.5, 99.5))
    for (let k = 0; k < 8; k++) { const u = arriba(k), d = abajo(k)
      v.push(k % 2 === 0 ? vela(71 + k, u - 1.5, r2(u), r2(u - 2.5), r2(u - 1)) : vela(71 + k, d + 1.5, r2(d + 2.5), r2(d), r2(d + 1))) }
    v.push(vela(79, ...dia79))
    return v
  }
  const v1 = bd(), d1 = B.detalleBandera(v1, P())
  const x = d1.rompe[79]
  ok(x && x.n === 8 && x.p === 70 && x.pico === 100 && x.arranque === 80 && r2(x.sube * 100) === 25 && r2(x.entrada) === 97.3 && x.suelo === 92.6 && r2(x.riesgo * 100) === 4.83 && x.banderin === false && x.hueco === false,
    `rompe en 79: bandera de 8 velas tras el pico de la vela 70, mástil 80 → 100 (+25 %), entrada 97,30, stop 92,60, riesgo 4,83 %, paralela (${JSON.stringify(x && { n: x.n, entrada: r2(x.entrada), suelo: x.suelo, riesgo: r2(x.riesgo * 100) })})`)
  ok(x && r2(x.arriba.y0) === 100 && r2(x.arriba.y1) === 97.3 && r2(x.abajo.y0) === 94.7 && r2(x.abajo.y1) === 92.3 && r2(x.objetivo) === 117.3,
    'las líneas para dibujar: arriba de 100 (el pico) a 97,30 (la vela 79); abajo de 94,70 a 92,30; objetivo 97,30 + 20 = 117,30')
  const s1 = band.serie(v1, P())
  ok(s1[79] === true && s1.slice(0, 79).every(z => z !== true), 'la ruptura salta en 79 y en ninguna antes (las velas que tocan justo la línea no la rompen)')
  const f1 = band.serie(v1, P({ momento: 'formada' }))
  ok(f1[78] === true && f1[77] === true && f1[76] === false && r2(d1.formada[78].entrada) === 97.3, 'formada en 77 (7 velas) y 78 (orden para mañana en 97,30); en 76 no (6 velas: menos de 7)')
  ok(band.serie(v1, P({ banderaMin: 9 }))[79] === false && band.serie(v1, P({ mastil: 30 }))[79] === false && band.serie(v1, P({ mastilVelas: 5 }))[79] === false,
    'con bandera de 9 velas como poco, mástil del 30 % o mástil en 5 velas, no')
  ok(band.serie(v1, P({ riesgo: 4.8 }))[79] === false && band.serie(v1, P({ riesgo: 4.9 }))[79] === true, 'riesgo 4,83 %: no con «≤ 4,8 %», sí con 4,9 %')
  const v2 = bd([97.8, 98.5, 97.5, 98.2, 1e6]), x2 = B.detalleBandera(v2, P()).rompe[79]
  ok(x2 && x2.entrada === 97.8 && x2.hueco === true && r2(x2.riesgo * 100) === 5.32, 'abre a 97,80, por encima de la línea: entrada 97,80, riesgo 5,20 ÷ 97,80 = 5,32 %')
  ok(band.serie(bd([96.8, 97.3, 96, 97, 1e6]), P())[79] === false, 'si el máximo llega justo a la línea (97,30), no rompe')
  const v3 = bd([96.8, 98.5, 96, 98.2, 2e6])
  ok(band.serie(v3, P({ volumen: 2.5 }))[79] === false && band.serie(v3, P({ volumen: 2 }))[79] === true && band.serie(v1, P({ volumen: 2 }))[79] === false, 'con 2 millones (×2 la media de 50): no con «volumen ≥ 2,5», sí con 2; con 1 millón y «≥ 2», no')
  const v4 = bd(); v4[75] = { ...v4[75], low: 90 }   // una mecha muy por debajo: la línea de abajo ya no se apoya igual y el canal es otro
  const x4 = B.detalleBandera(v4, P()).rompe[79]
  ok(!x4 || x4.suelo === 90, 'una mecha a 90 en la bandera: o no hay bandera o el stop baja a 90 (el mínimo de la bandera)')
  ok(band.serie(v1, P())[58] === null, 'antes de la vela 60, sin dato')

  // ── 1b · En «Oportunidades»: la víspera, «A punto» con la orden en 97,30; el día 79, «Han roto hoy» con el mástil y las dos líneas.
  const ap = O.oportunidadesDe(v1.slice(0, 79)).oportunidades.filter(o => o.setup === 'bandera'), hoy = O.oportunidadesDe(v1).oportunidades.filter(o => o.setup === 'bandera')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && r2(ap[0].entrada) === 97.3 && ap[0].stop === 92.6 && ap[0].bandera.enHoy === false, '«Oportunidades», la víspera: bandera «A punto», orden en 97,30, stop 92,60 (la línea acaba mañana)')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].caja.n === 8 && hoy[0].bandera.fechaPico === v1[70].date && hoy[0].bandera.fechaArranque === v1[55].date && hoy[0].bandera.hasta === v1[79].date && hoy[0].bandera.enHoy === true,
    '«Oportunidades», el día 79: «Han roto hoy», bandera de 8 velas, mástil desde la vela 55 (la primera con el mínimo más bajo, 80, de las 15 antes del pico) hasta el pico, líneas hasta la vela 79')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.banderaAlcista?.grupo === 'rupturas' && rup.includes('banderaAlcista'), 'con su ficha en «Rupturas»')
  ok(band.valida(P()).length === 0 && band.valida(P({ banderaMin: 25 })).length > 0, 'valida: bandera de 25 a 20 velas no')
  ok(band.calentamiento(P()) === 151, `calentamiento 151 (la EMA 50 × 3) (${band.calentamiento(P())})`)
  ok(band.frase(P()).startsWith('rompe por arriba una bandera alcista') && band.frase(P({ momento: 'formada' })).startsWith('ha formado una bandera alcista'), `frase: «${band.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const caso of CASOS) {
    const filas = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${caso.s}' and fecha >= '2024-01-01' and fecha <= '${caso.fecha}' order by fecha`)
    const i = filas.length - 1
    if (i < 0 || filas[i].date !== caso.fecha) { ok(false, `${caso.s} ${caso.fecha}: no hay vela de ese día en la base`); continue }
    const y = B.detalleBandera(filas, P()).rompe[i]
    ok(!!y === caso.salta, `Bandera · ${caso.s} ${caso.fecha}: ${caso.salta ? 'debe saltar' : 'no debe saltar'} → ${y ? `entrada ${r2(y.entrada)}, stop ${r2(y.suelo)}, riesgo ${r2(y.riesgo * 100)} %` : 'no salta'}`)
  }
  console.log(fallos ? `bandera: ${fallos} fallo(s)` : 'bandera: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

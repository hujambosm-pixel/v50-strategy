// scripts/comprobaciones/triangulo.js — §404: la condición «Triángulo o cuña alcista» (lib/condiciones/triangulo.js), su fila en
// «Oportunidades», las alertas, el gráfico y la orden y el stop del patrón. 1) Cuentas a mano con las velas del ejemplo de libro de la
// galería (lib/screener/galeria.js, dibujadas vela a vela). 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base local (los
// nueve que Sergi dio por buenos el 16/12, con la fecha de su SEÑAL y la de la compra, y TDY el 31/07, que solo pinchó la línea).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// [símbolo, señal, compra, a qué precio, stop, tipo]
const CASOS = [
  ['ULTA', '2026-10-08', '2026-10-09', 568.14, 539.01, 'ascendente'], ['TDY', '2026-08-03', '2026-08-04', 675.63, 629.17, 'ascendente'],
  ['COO', '2026-08-03', '2026-08-05', 74.80, 71.15, 'simetrico'], ['EBAY', '2026-06-24', '2026-06-29', 109.52, 105.09, 'cuna'],
  ['MSFT', '2026-09-25', '2026-09-29', 513.33, 491.33, 'simetrico'], ['PH', '2026-08-03', '2026-08-04', 1004.21, 946.07, 'ascendente'],
  ['KEYS', '2026-01-15', '2026-01-21', 215.41, 205.00, 'ascendente'], ['FFIV', '2026-03-03', '2026-03-04', 281.98, 266.68, 'simetrico'],
  ['CSCO', '2026-07-09', '2026-07-10', 119.48, 111.67, 'cuna'],
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/condiciones/triangulo.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js'), A = require(R + '/lib/alertas/patrones.js'), G = require(R + '/lib/screener/galeria.js')
  const PO = require(R + '/lib/condiciones/patronOrden.js'), PG = require(R + '/lib/patronesGrafico.js')
  const cond = K.CONDICIONES_NIVEL.trianguloAlcista
  const P = (x = {}) => ({ momento: 'rompe', tipo: 'todos', velasMin: 15, velasMax: 60, altoMin: 5, riesgo: 8, volumen: 0, ...x })

  // ── 1 · A mano, con el ejemplo de libro. 0–149: sube de 50 a 97; 150: TECHO, máximo 100,50. 151–174: oscilan entre la línea de arriba
  //   (de 100,50 casi plana) y la de abajo, que sube 0,25 por vela desde 91,80 (triángulo ASCENDENTE). La 173 toca abajo con mínimo
  //   97,55 + 0,15 × (100,40 − 97,55) = 97,98: el último apoyo, el STOP. 175: cierra a 101,20 sobre la línea (100,01 en la 174) con máximo
  //   101,60: la SEÑAL, orden en 101,60. 176: máximo 101,40 < 101,60 → la orden BAJA a 101,40. 177: llega a 102,50 → compra a 101,40,
  //   riesgo (101,40 − 97,98) ÷ 101,40 = 3,37 %.
  const L = G.ejemploDe('triangulo', 'si'), v1 = L.velas, d1 = N.detalleTriangulo(v1, P())
  const s1 = d1.senal[175]
  ok(s1 && s1.tipo === 'ascendente' && s1.P === 150 && s1.orden === 101.6 && s1.stop === 97.98 && s1.iStop === 173, `la vela 175 da la señal de un triángulo ascendente: techo en la 150, orden 101,60, stop 97,98 (${s1 ? `${s1.tipo}, P ${s1.P}, orden ${s1.orden}, stop ${s1.stop}` : 'sin señal'})`)
  ok(d1.formada[175]?.entrada === 101.6 && d1.formada[176]?.entrada === 101.4 && d1.formada[176].pasos.length === 1, 'al cierre de la 175 la orden va en 101,60; al de la 176 (máximo 101,40), baja a 101,40')
  const x1 = d1.rompe[177]
  ok(x1 && x1.entrada === 101.4 && x1.hueco === false && x1.espera === 2 && r2(x1.riesgo * 100) === 3.37 && r2(x1.objetivo) === r2(101.4 + x1.altoIni), `la 177 compra a 101,40, riesgo 3,37 % (${x1 ? `${x1.entrada}, ${r2(x1.riesgo * 100)} %` : 'no compra'})`)
  ok(d1.senal.filter(Boolean).length === 1 && d1.rompe.filter(Boolean).length === 1, 'una sola señal y una sola compra en todo el ejemplo')
  ok(cond.serie(v1, P())[177] === true && cond.serie(v1, P())[176] === false && cond.serie(v1, P({ momento: 'formada' }))[176] === true && cond.serie(v1, P({ momento: 'formada' }))[177] === false,
    'la serie: «rompe» el 177; «señal dada, orden puesta» el 175 y el 176, ya no el 177')
  const cambia = (k, b) => v1.map((x, i) => i === k ? { ...x, ...b } : x)
  { const y = N.detalleTriangulo(cambia(177, { open: 101.8, low: 101.5 }), P()).rompe[177]
    ok(y && y.entrada === 101.8 && y.hueco === true && r2(y.riesgo * 100) === 3.75, 'si la 177 abre a 101,80, por encima de la orden: compra a la apertura, riesgo (101,80 − 97,98) ÷ 101,80 = 3,75 %') }
  { const v = cambia(175, { close: 99.9 }), d = N.detalleTriangulo(v, P())
    ok(!d.senal[175] && !d.rompe[177], 'pinchazo: la 175 llega a 101,60 con la mecha pero cierra a 99,90 (bajo la línea): no hay señal') }
  { const v = cambia(176, { high: 101.2, low: 97.5, close: 98.2 }), d = N.detalleTriangulo(v, P())
    ok(d.senal[175] && !d.rompe[177] && !d.formada[176], 'si la 176 toca el stop (mínimo 97,50 ≤ 97,98), la orden se cancela: la 177 no compra') }
  // (cerrar bajo la EMA 50 también cancela; en este ejemplo la EMA 50 queda por debajo del stop, así que lo vigilan los casos reales)
  ok(N.detalleTriangulo(v1, P({ tipo: 'simetrico' })).rompe[177] == null && N.detalleTriangulo(v1, P({ tipo: 'ascendente' })).rompe[177] != null, 'con «Qué figura: triángulo simétrico» no lo ve; con «ascendente», sí')
  ok(cond.serie(v1, P({ volumen: 2 }))[177] === false && cond.serie(v1, P({ volumen: 1.9 }))[177] === true, 'volumen el día de la compra 1,6 millones; su media de las 50 anteriores, (24 × 1 + 24 × 0,6 + 1,8 + 1) ÷ 50 = 0,824 millones: ×1,94 → no con «≥ 2», sí con «≥ 1,9»')
  ok(cond.serie(v1, P({ riesgo: 3 }))[177] === false, 'con riesgo máximo del 3 %, el 3,37 % no compra')
  { const n = G.ejemploDe('triangulo', 'no'), d = N.detalleTriangulo(n.velas, P()); ok(!d.senal.some(Boolean) && !d.rompe.some(Boolean), 'el «no» de la galería (solo pincha la línea): ninguna señal') }

  // ── 1b · «Oportunidades», alertas, gráfico y la orden del patrón
  const ap = O.oportunidadesDe(v1.slice(0, 177)).oportunidades.filter(o => o.setup === 'triangulo'), hoy = O.oportunidadesDe(v1.slice(0, 178)).oportunidades.filter(o => o.setup === 'triangulo')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && ap[0].entrada === 101.4 && ap[0].stop === 97.98 && ap[0].triangulo.fechaSenal === v1[175].date && ap[0].triangulo.haceVelas === 1 && ap[0].triangulo.bajadas === 1,
    '«Oportunidades», la víspera: «A punto», orden 101,40 (bajada una vez), stop 97,98, señal hace 1 vela')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].entrada === 101.4 && hoy[0].triangulo.fechaTecho === v1[150].date && hoy[0].quitado === null && hoy[0].vol?.ruptura != null,
    '«Oportunidades», el 177: «Han roto hoy», con el techo y las líneas para dibujar')
  ok(A.claveFila(ap[0]) === A.claveFila(hoy[0]) && A.claveFila(hoy[0]) === `triangulo|${v1[175].date}`, 'alertas: la víspera y el día que compra son la misma señal (misma clave)')
  ok(O.filtroValeEn('triangulo', 'seca') === true && O.filtroValeEn('triangulo', 'vol') === true && A.SETUPS_PATRON.includes('triangulo'), 'filtros ⚙ con «volumen al romper» y «volumen seco dentro»; y en las alertas de patrones')
  { const bajo = O.oportunidadesDe(v1.slice(0, 178).map((b, i) => i === 173 ? { ...b, low: 98.8 } : b)).oportunidades.find(o => o.setup === 'triangulo')
    ok(!bajo || bajo.quitado === null, 'un triángulo no se quita nunca como «posible OPA» (su figura mide al menos un 5 %)') }
  const g = PG.patronesDelGrafico(v1.slice(0, 178), {})
  ok(g.marcas.some(m => m.time === v1[177].date && m.text === 'Triángulo') && g.segmentos.some(s => s.color === PG.COLORES_PATRON.triangulo && s.desde === v1[150].date && s.hasta === v1[175].date), 'gráfico: ▲ «Triángulo» el 177 y la línea de arriba del 150 al 175')
  const np = PO.nivelesPatron(v1, 'trianguloAlcista', {})
  ok(np && np.alCierre === false && np.rompe[177]?.entrada === 101.4 && np.rompe[177]?.stop === 97.98 && np.marca[176] === 97.98 && PO.PATRONES_ORDEN.trianguloAlcista, 'orden y stop del patrón: compra el 177 a 101,40 con stop 97,98')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.trianguloAlcista?.grupo === 'rupturas' && rup.includes('trianguloAlcista'), 'con su ficha en «Rupturas»')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ velasMin: 60, velasMax: 20 })).length > 0, 'valida: el techo «al menos 60, como mucho 20 velas antes» no')
  ok(cond.calentamiento(P()) === 300, `calentamiento 300 (${cond.calentamiento(P())})`)
  ok(cond.frase(P()).startsWith('salta la orden de un triángulo o una cuña alcista') && cond.frase(P({ momento: 'formada', tipo: 'cuna' })).startsWith('da la señal de una cuña descendente'), `frase: «${cond.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const [s, fs, fc, px, stop, tipo] of CASOS) {
    const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '2024-06-01' and fecha <= '${fc}' order by fecha`)
    const i = v.length - 1, is = v.findIndex(b => b.date === fs)
    if (i < 0 || v[i].date !== fc || is < 0) { ok(false, `${s}: no hay velas del ${fs} o del ${fc} en la base`); continue }
    const d = N.detalleTriangulo(v, P()), y = d.rompe[i]
    ok(d.senal[is]?.tipo === tipo && y && y.t === is && r2(y.entrada) === px && r2(y.stop) === stop,
      `Triángulo · ${s}: señal ${fs} (${tipo}) y compra ${fc} a ${px}, stop ${stop} → ${y ? `${d.senal[is]?.tipo}, ${r2(y.entrada)}, stop ${r2(y.stop)}, riesgo ${r2(y.riesgo * 100)} %` : 'no compra'}`)
  }
  { const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = 'TDY' and fecha >= '2024-06-01' and fecha <= '2026-07-31' order by fecha`)
    const i = v.length - 1, d = N.detalleTriangulo(v, P())
    ok(v[i].date === '2026-07-31' && v[i].high > v[i].close && !d.senal[i] && !d.formada[i], 'TDY 31/07/2026: pincha la línea con la mecha y cierra por debajo: sin señal') }
  console.log(fallos ? `triangulo: ${fallos} fallo(s)` : 'triangulo: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

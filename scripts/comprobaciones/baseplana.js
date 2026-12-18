// scripts/comprobaciones/baseplana.js — §407: la condición «Base plana larga» (lib/condiciones/baseplana.js), su fila en «Oportunidades», las
// alertas, el gráfico y la orden y el stop del patrón. 1) Cuentas a mano con las velas del ejemplo de libro de la galería
// (lib/screener/galeria.js: tramos rectos con mechas de 0,60). 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base local (los
// ocho que Sergi dio por buenos el 18/12 y los cuatro que descartó).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// [símbolo, señal, compra, a qué precio, stop] (las cifras del prototipo del 18/12)
const CASOS = [['CASY', '2026-01-08', '2026-01-09', 592.18, 551.41], ['MS', '2026-05-20', '2026-05-21', 198.07, 186.45], ['PNW', '2026-06-25', '2026-06-26', 107.77, 101.89],
  ['AIZ', '2026-10-29', '2026-10-30', 295.25, 278.63], ['HAS', '2025-12-11', '2025-12-17', 81.74, 79.42], ['ECL', '2026-01-26', '2026-01-27', 284.78, 270],
  ['GS', '2026-05-21', '2026-05-22', 999.5, 920.8], ['NSC', '2026-07-10', '2026-07-13', 328.58, 306.78]]
const NO = [['MCO', '2026-01-06'], ['GL', '2026-05-19'], ['OMC', '2026-08-27'], ['DIS', '2026-10-29']]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/condiciones/baseplana.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js'), A = require(R + '/lib/alertas/patrones.js'), G = require(R + '/lib/screener/galeria.js')
  const PO = require(R + '/lib/condiciones/patronOrden.js'), PG = require(R + '/lib/patronesGrafico.js')
  const cond = K.CONDICIONES_NIVEL.basePlanaLarga
  const P = (x = {}) => ({ momento: 'rompe', velasMin: 30, velasMax: 120, toques: 5, hondoMin: 8, hondoMax: 25, riesgo: 8, volumen: 0, ...x })

  // ── 1 · A mano, con el libro. Cierres en tramos rectos (máximo = cierre + 0,60, mínimo = cierre − 0,60): 70 → 88 (vela 130) → 94 (137) →
  //   99,40 (138, máximo 100 = el techo) y la base: 91 (146), 99 (154), 89 (162: mínimo 88,40), 99,20 (172), 93 (180), 99 (188), 94,50 (196),
  //   99,30 (204), 96,50 (210), 99,10 (216), 97 (222), 99,20 (228), 97,40 (232). Base 138–232 = 95 velas; hondo (100 − 88,40) ÷ 100 = 11,6 %;
  //   toques (máximos de swing ≥ 97): 138, 154, 172, 188, 204, 216, 228. Mitad = 94,20; las 10 últimas (223–232) bajan como mucho a 96,77
  //   (la 223: cierre 97 + 2,20 × 1/6 = 97,37 − 0,60): el stop. 233: cierra a 100,80 > 100 con máximo 101,50 → SEÑAL, orden en 101,50.
  //   234: máximo 101,10 → la orden BAJA a 101,10. 235: llega a 102,20 → compra a 101,10, riesgo (101,10 − 96,77) ÷ 101,10 = 4,28 %.
  const L = G.ejemploDe('plana', 'si'), v1 = L.velas, d1 = N.detalleBasePlana(v1, P())
  const s1 = d1.senal[233]
  ok(s1 && s1.s === 138 && s1.f === 232 && s1.n === 95 && s1.techo === 100 && s1.suelo === 88.4 && s1.toques.join() === '138,154,172,188,204,216,228' && s1.stop === 96.77 && s1.orden === 101.5,
    `la vela 233 da la señal: base 138–232 (95 velas), techo 100, fondo 88,40, 7 toques, stop 96,77, orden 101,50 (${s1 ? JSON.stringify([s1.s, s1.f, s1.techo, s1.suelo, s1.toques.length, s1.stop, s1.orden]) : 'sin señal'})`)
  ok(r2(s1?.hondo * 100) === 11.6, 'hondo 11,6 %')
  ok(d1.formada[233]?.entrada === 101.5 && d1.formada[234]?.entrada === 101.1, 'al cierre de la 233 la orden va en 101,50; al de la 234 (máximo 101,10), baja a 101,10')
  const x1 = d1.rompe[235]
  ok(L.dia === 235 && x1 && x1.entrada === 101.1 && x1.hueco === false && r2(x1.riesgo * 100) === 4.28, `la 235 compra a 101,10, riesgo 4,28 % (${x1 ? `${x1.entrada}, ${r2(x1.riesgo * 100)} %` : 'no compra'})`)
  ok(d1.senal.filter(Boolean).length === 1 && d1.rompe.filter(Boolean).length === 1, 'una sola señal y una sola compra en todo el ejemplo')
  const cambia = (k, b) => v1.map((x, i) => i === k ? { ...x, ...b } : x)
  ok(!N.detalleBasePlana(cambia(233, { close: 99.8 }), P()).senal[233], 'si la 233 cierra a 99,80 (bajo el techo) aunque su mecha llegue a 101,50: no hay señal')
  { const d = N.detalleBasePlana(cambia(234, { low: 96.7, close: 97.5 }), P()); ok(d.senal[233] && !d.rompe[235] && !d.formada[234], 'si la 234 toca el stop (mínimo 96,70 ≤ 96,77), la orden se cancela') }
  ok(cond.serie(v1, P({ toques: 8 }))[235] === false && cond.serie(v1, P({ toques: 7 }))[235] === true, 'con «toques ≥ 8» no lo ve (tiene 7); con 7, sí')
  ok(cond.serie(v1, P({ hondoMin: 12 }))[235] === false && cond.serie(v1, P({ hondoMax: 11 }))[235] === false, 'con hondo de 12 % o más, o de 11 % como mucho, no lo ve (11,6 %)')
  ok(cond.serie(v1, P({ riesgo: 4 }))[235] === false, 'con riesgo máximo del 4 %, el 4,28 % no compra')
  ok(cond.serie(v1, P({ velasMax: 60 }))[235] === false, 'con la base de 60 velas como mucho no la ve (los 5 toques necesitan más)')
  ok(cond.serie(v1, P({ momento: 'formada' }))[234] === true && cond.serie(v1, P({ momento: 'formada' }))[235] === false, '«señal dada, orden puesta» la 233 y la 234, ya no la 235')
  // Cada base rompe una vez (opción A de Sergi, 18/12): si la vela de la compra (235) tiene máximo 102 y la 236 cierra a 102,10, la misma caja con
  // la 235 como techo nuevo daba otra señal el 236 (el prototipo la daba); ya no. Si la orden se cancela, la base sigue viva (NSC, abajo).
  { const d = N.detalleBasePlana(cambia(235, { high: 102 }), P()); ok(d.rompe[235] && d.senal.filter(Boolean).length === 1 && !d.senal[236], 'cada base rompe una vez: con la 235 de máximo 102, la 236 (cierra a 102,10) ya no da otra señal') }
  { const n = G.ejemploDe('plana', 'no'), d = N.detalleBasePlana(n.velas, P()); ok(!d.senal.some(Boolean) && !d.rompe.some(Boolean), 'el «no» de la galería (solo 3 toques): ninguna señal') }

  // ── 1b · «Oportunidades», alertas, gráfico y la orden del patrón
  const ap = O.oportunidadesDe(v1.slice(0, 235)).oportunidades.filter(o => o.setup === 'plana'), hoy = O.oportunidadesDe(v1.slice(0, 236)).oportunidades.filter(o => o.setup === 'plana')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && ap[0].entrada === 101.1 && ap[0].stop === 96.77 && ap[0].plana.haceVelas === 1 && ap[0].plana.bajadas === 1 && ap[0].plana.toques === 7,
    '«Oportunidades», la víspera: «A punto», orden 101,10 (bajada una vez), stop 96,77, 7 toques')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].caja.desde === v1[138].date && hoy[0].caja.hasta === v1[232].date && hoy[0].caja.techo === 100 && hoy[0].quitado === null,
    '«Oportunidades», el 235: «Han roto hoy», con la caja de la base 138–232')
  ok(A.claveFila(ap[0]) === A.claveFila(hoy[0]) && A.claveFila(hoy[0]) === `plana|${v1[233].date}` && A.SETUPS_PATRON.includes('plana'), 'alertas: la misma señal la víspera y el día de la compra')
  ok(O.filtroValeEn('plana', 'seca') === true && O.filtroValeEn('plana', 'vol') === true, 'filtros ⚙: con «volumen seco dentro» (la base) y «volumen al romper»')
  ok(O.oportunidadesDe(v1.slice(0, 236)).oportunidades.filter(o => o.setup === 'plana' && o.riesgo < O.RIESGO_MINIMO).every(o => o.quitado === null), 'sin quitar por «posible OPA» (una base de un 8 % de hondo o más)')
  const g = PG.patronesDelGrafico(v1.slice(0, 236), {})
  ok(g.marcas.some(m => m.time === v1[235].date && m.text === 'Base plana') && g.segmentos.some(s => s.color === PG.COLORES_PATRON.plana && s.desde === v1[138].date && s.hasta === v1[232].date && s.y0 === 100 && s.y1 === 100)
    && g.segmentos.some(s => s.color === PG.COLORES_PATRON.plana && s.discontinuo && s.desde === v1[232].date && s.hasta === v1[233].date),
    'gráfico: ▲ «Base plana» el 235, la caja con el techo 100 de la 138 a la 232 y el techo discontinuo hasta la señal')
  const np = PO.nivelesPatron(v1, 'basePlanaLarga', {})
  ok(np && np.rompe[235]?.entrada === 101.1 && np.rompe[235]?.stop === 96.77 && np.marca[234] === 96.77 && PO.PATRONES_ORDEN.basePlanaLarga, 'orden y stop del patrón: compra el 235 a 101,10 con stop 96,77')
  ok(PG.CONDICIONES_PATRON.basePlanaLarga && PG.patronesDeRegla({ entrada: { senal: { c: 'basePlanaLarga', p: {} } } }).length === 1, 'aviso de estrategia semanal: la base plana cuenta como patrón')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.basePlanaLarga?.grupo === 'rupturas' && rup.includes('basePlanaLarga'), 'con su ficha en «Rupturas»')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ velasMin: 80, velasMax: 40 })).length > 0 && cond.valida(P({ hondoMin: 20, hondoMax: 10 })).length > 0, 'valida: base o hondo «como mucho» menor que «al menos», no')
  ok(cond.frase(P()).startsWith('salta la orden de una base plana larga'), `frase: «${cond.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  const velasDe = (s, hasta) => sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '2024-01-01' and fecha <= '${hasta}' order by fecha`)
  for (const [s, fs, fc, px, stop] of CASOS) {
    const v = await velasDe(s, fc)
    const i = v.length - 1, y = N.detalleBasePlana(v, P()).rompe[i]
    ok(v[i]?.date === fc && y && v[y.t].date === fs && r2(y.entrada) === px && r2(y.stop) === stop && y.toques.length >= 5,
      `Base plana · ${s}: señal ${fs} y compra ${fc} a ${px}, stop ${stop} → ${y ? `señal ${v[y.t].date}, ${r2(y.entrada)}, stop ${r2(y.stop)}, ${y.n} velas, ${y.toques.length} toques, riesgo ${r2(y.riesgo * 100)} %` : 'no compra'}`)
  }
  for (const [s, f] of NO) {
    const v = await velasDe(s, f), i = v.length - 1, d = N.detalleBasePlana(v, P())
    ok(v[i]?.date === f && !d.rompe[i] && !d.senal[i], `Base plana · ${s} ${f}: no sale (Sergi lo descartó)`)
  }
  console.log(fallos ? `baseplana: ${fallos} fallo(s)` : 'baseplana: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

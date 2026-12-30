// scripts/comprobaciones/replay-compra-vende.js — «Compra» y «Vende» del Replay (lib/replay/compraVende.js, docs/builder.md §481), con velas
// INVENTADAS y lo esperado calculado a mano. Termina en 0 si todo da lo esperado.
// Regla (como la 23.6, con SMA 2): orden de compra en el máximo de la última vela, que solo baja; si una vela cierra bajo la SMA 2, orden de
// venta en su mínimo, que solo sube. El Replay empieza en la vela 3.
//   3: cierra 105 (máx 109) → orden 109 · 4: máx 107, no llega → 107 · 5: máx 106,5 → 106,5 · 6: abre 107 → COMPRA a 107
//   8: cierra 108 bajo la SMA 2 (110) → venta en 107 · 9: mín 107,5, no llega · 10: mín 105 → VENDE a 107 y pone compra en 109 · 11: máx 108 → 108
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const igual = (a, b, t) => { const c = JSON.stringify(a) === JSON.stringify(b); console.log(`${c ? 'OK  ' : 'MAL '} ${t}${c ? '' : ` → ${JSON.stringify(a)}`}`); if (!c) fallos++ }
const XS = [[100, 101, 99, 100], [100, 103, 99, 102], [102, 110, 101, 109], [108, 109, 104, 105], [105, 107, 103, 106], [106, 106.5, 104, 105], [107, 112, 106, 111], [111, 113, 110, 112],
  [112, 112, 107, 108], [108, 109, 107.5, 108.5], [108.5, 109, 105, 106], [106, 108, 105, 107], [107, 107.5, 106, 106.5]]
const F = XS.map((_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10)), n = (l) => (l || []).map(f => F.indexOf(f))
const velas = XS.map(([open, high, low, close], i) => ({ date: F[i], open, high, low, close, volume: 1 }))
;(async () => {
  await C0.prepara(); C0.registra(R)
  const { senalesPar, marcasPar, textoHoyPar, ventaResuelta } = require(R + '/lib/replay/compraVende.js'), M = require(R + '/lib/replay/motor.js')
  const VR = require(R + '/lib/replay/vistaReplay.js')
  const base = { tipo: 'editor', formato: 1, motor: 1, nombre: 'p', parametros: { version: 1, lista: [], restricciones: [] } }
  const est = { tipo: 'estrategia', id: 1, params: {}, def: { ...base, entrada: { senal: { c: 'siempre', p: {} }, orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }, revisaSalidasEnLaVelaDeEntrada: false },
    stops: [{ id: 't', tipo: 'trailing', nivel: { campo: 'low', velas: 1 }, si: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'SMA', periodo: 2 } }, motivo: 'x', historial: 'siSube', fechaHistorial: 'vela' }], salidas: [] } }
  const cond = (...k) => ({ tipo: 'condicion', filas: k }), op = { velas, fechasDe: (s) => s.filas.map(k => F[k]), desde: F[3] }
  const r = senalesPar({ compra: est, venta: est }, op)
  igual([n(r.puntosCompra), n(r.compras), n(r.puntosVenta), n(r.ventas)], [[3, 4, 5, 10, 11], [6], [8], [10]], 'misma estrategia: puntos de compra 3, 4, 5, 10 y 11; compra en la 6; punto de venta en la 8; vende en la 10')
  igual([r.operaciones[0].pEntrada, r.operaciones[0].pSalida], [107, 107], 'compra a 107 (abre por encima de 106,5) y vende a 107')
  igual(n(r.saltos), [3, 4, 5, 8, 10, 11], '«Señal ⏭» va a los puntos, no a las ejecuciones')
  igual(n(senalesPar({ compra: est, venta: est }, { ...op, desde: null }).compras).some(k => k < 3), true, 'sin fecha de inicio habría comprado antes de la 3: con ella se parte de cero')
  const soloC = senalesPar({ compra: est }, op), soloV = senalesPar({ venta: est }, op)
  igual([n(soloC.saltos), n(soloC.compras), soloC.ventas, soloC.puntosVenta], [[3, 4, 5, 10, 11], [6], [], []], '«Vende» vacío: ni puntos ni ventas')
  igual([n(soloV.saltos), n(soloV.ventas), soloV.compras], [[8], [10], []], '«Compra» vacío: solo la venta')
  igual(senalesPar({}, op), null, 'las dos vacías: nada')
  const dc = senalesPar({ compra: cond(2, 4, 9), venta: cond(7) }, op)
  igual([n(dc.puntosCompra), n(dc.compras), n(dc.puntosVenta), n(dc.ventas)], [[4, 9], [5, 10], [7], [8]], 'dos condiciones: la señal de la 2 es de antes; compra 5 y 10, vende 8')
  const dcc = senalesPar({ compra: cond(4, 9), venta: cond(7) }, { ...op, ejecucion: 'cierre' })
  igual([n(dcc.compras), n(dcc.ventas)], [[4, 9], [7]], 'con las órdenes al cierre: en la misma vela')
  const m1 = senalesPar({ compra: est, venta: cond(7) }, op)
  igual([n(m1.puntosCompra), n(m1.compras), n(m1.ventas), m1.operaciones.map(o => [o.pEntrada, o.pSalida])], [[3, 4, 5, 8, 9], [6, 10], [8], [[107, 112], [109, null]]], 'compra con la estrategia y vende con una condición (7): vende a la apertura de la 8 (112); la orden baja de 112 a 109 y compra en la 10')
  const m2 = senalesPar({ compra: cond(3), venta: est }, op)
  igual([n(m2.compras), n(m2.puntosVenta), n(m2.ventas), m2.operaciones.map(o => [o.pEntrada, o.pSalida])], [[4], [5, 8], [10], [[105, 107]]], 'compra con una condición (3) y vende con la estrategia: 105 → 107, con la orden en 104 y luego en 107')
  igual(ventaResuelta({ params: { n: 7 }, def: { ...base, parametros: { version: 1, restricciones: [], lista: [{ nombre: 'n', tipo: 'entero', min: 1, max: 20, paso: 1, defecto: 5 }, { nombre: 'q', tipo: 'sino', defecto: false }] }, stops: [{ tipo: 'porcentaje', pct: '$n' }, { tipo: 'porcentaje', pct: 1, activa: '$q' }], salidas: [] } }).stops, [{ tipo: 'porcentaje', pct: 7 }], 'los números de la segunda estrategia van puestos y lo apagado no pasa')
  // El motor con dos condiciones: 1.000 €, invertir 100 %: compra en la 5 a 106 (9 acciones) y vende en la 8 a 112 → +54.
  const estado = { version: 1, valores: ['A'], desde: F[3], hoy: F[9], capitalInicial: 1000, comision: 0, ejecucion: 'apertura', acciones: [], auto: [{ desde: F[3], hasta: null, sale: 'estrategia', orden: { tam: { modo: 'invertir', pct: 100 }, stop: { modo: 'no' }, rr: null, sigue: null } }] }
  const c = M.calcula(estado, { A: velas }, { senales: { A: dc } })
  igual(c.operaciones.map(o => [o.fechaEntrada, o.precioEntrada, o.fechaSalida, o.precioSalida, o.acciones, o.resultado]), [[F[5], 106, F[8], 112, 9, 54]], '«Ejecutar solo» con dos condiciones: 9 acciones de 106 a 112, +54 €')
  igual(M.calcula({ ...estado, hoy: F[11] }, { A: velas }, { senales: { A: r } }).operaciones.map(o => [o.fechaEntrada, o.fechaSalida]), [[F[6], F[10]]], '«Ejecutar solo» con la estrategia: de la 6 a la 10')
  const T = require(R + '/lib/replay/orden.js').tradesDe(c, 'A', velas)[0]
  igual([T.capIni, T.capFin, T.dias, T.ddOperacion != null], [954, 1008, 3, true], 'la etiqueta entera: 954 € → 1.008 €, 3 días y su caída')
  // Marcas
  const mk = marcasPar(r, F[8])
  igual(mk.map(x => [n([x.date])[0], x.position, x.shape]), [[3, 'aboveBar', 'circle'], [4, 'aboveBar', 'circle'], [5, 'aboveBar', 'circle'], [8, 'belowBar', 'circle'], [6, 'belowBar', 'arrowUp']], 'hasta hoy (8): puntos encima (compra) y debajo (venta), ▲ en la 6; nada de después')
  igual([marcasPar(r, F[12], { ordenes: false }).map(x => x.shape), marcasPar(r, F[12], { ejecuciones: false }).every(x => x.shape === 'circle')], [['arrowUp', 'arrowDown'], true], '«👁 Ver» oculta las órdenes o las ejecuciones')
  igual(marcasPar(r, F[12], { ordenes: false }, [{ date: F[6], shape: 'arrowUp' }]).map(x => x.shape), ['arrowDown'], 'si la compra ya la marca tu operación, no se repite')
  igual([textoHoyPar(r, F[10]), textoHoyPar(r, F[7])], ['hoy: ▼ vende · ● señal de compra', 'hoy, ninguna señal'], 'la cabecera dice lo de hoy')
  // Vista del screener: A está en la lista hasta la 5 → la compra de la 6 no cuenta ni la copia «Ejecutar solo».
  const fv = VR.filtraSenalesVista({ A: r }, { tipo: 'vista', semanas: [[F[0], ['A']], [F[6], []]] }).A
  igual([n(fv.puntosCompra), fv.compras, fv.operaciones, n(fv.saltos)], [[3, 4, 5], [], [], [3, 4, 5, 8]], 'con una vista: fuera las compras de los días en que el valor no está en la lista')
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

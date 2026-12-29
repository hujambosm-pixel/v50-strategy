// scripts/comprobaciones/como-vendo.js — §470: «Cómo vendo» con una orden en el mínimo de la vela de la señal de venta. Velas inventadas y
// cuentas a mano: se compra a 90 el día 2; la señal de venta (cierra por debajo del anterior) salta el 5, que cierra a 100 con mínimo en 97.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const { interpreta } = require(R + '/lib/editor/interprete.js')
  const { validaDefinicion, fraseDefinicion } = require(R + '/lib/editor/definicion.js')
  const T = require(R + '/lib/builder/tarjetas.js'), { entraSale } = require(R + '/lib/builder/entraSale.js')
  const { diagnostico } = require(R + '/lib/diagnostico.js'), { fraseEstrategia } = require(R + '/lib/alertas/motor.js')
  const v = (d, open, high, low, close) => ({ date: '2024-01-' + String(d).padStart(2, '0'), open, high, low, close, volume: 1e6 })
  const antes = [v(1, 88, 91, 87, 90), v(2, 90, 104, 89, 103), v(3, 103, 106, 102, 105), v(4, 105, 107, 103, 104)]
  // Señal de venta: cierra por debajo del cierre de la vela anterior. Compra: a la apertura del día 2, a 90.
  const BAJA = { id: 's1', tipo: 'condicion', motivo: 'salida', precio: 'apertura', si: { c: 'cambioPrecio', p: { n: 1, lado: 'debajo' } } }
  const def = (ordenVenta, extra = {}) => ({ tipo: 'editor', formato: 1, motor: 1, nombre: 'x', parametros: { version: 1, lista: [], restricciones: [] }, entrada: { senal: { c: 'siempre', p: {} }, orden: { tipo: 'apertura' } }, stops: [], salidas: [BAJA], ...(ordenVenta ? { ordenVenta } : {}), ...extra })
  const FIJA = { tipo: 'minimo', ajuste: 'fijo' }, SUBE = { tipo: 'minimo', ajuste: 'soloSube' }
  const corre = (d, bars) => interpreta(d, bars, {}, {})
  const primera = (r) => { const t = r.trades[0]; return t ? `${+t.entryDate.slice(8)}@${t.entryPrice}→${+t.exitDate.slice(8)}@${t.exitPrice}` : r.openPosition ? 'abierta' : '(nada)' }
  const es = (d, bars, x, t) => { const p = primera(corre(d, bars)); ok(p === x, `${t}: ${p}${p === x ? '' : ' · se esperaba ' + x}`) }
  // La 4 cierra a 106: la primera señal de venta es la 5 (cierra a 100, con mínimo en 97).
  const base = [...antes.slice(0, 3), v(4, 105, 107, 103, 106), v(5, 105, 106, 97, 100)]
  const falsa = [...base, v(6, 99, 104, 98, 103), v(7, 103, 108, 102, 107), v(8, 107, 113, 106, 112)]
  es(def(null), falsa, '2@90→6@99', 'sin la orden, como siempre: vende a la apertura siguiente')
  es(def(FIJA), falsa, 'abierta', 'venta en falso: no baja a 97, no vende')
  ok(corre(def(FIJA), falsa).grafico.ordenes.some(o => o.lado === 'venta' && o.fin === 'abierta' && o.niveles.at(-1).precio === 97), 'y la orden sigue puesta en 97')
  const poco = [...base, v(6, 99, 100, 96, 97), v(7, 97, 98, 90, 91)]
  es(def(FIJA), poco, '2@90→6@97', 'cae poco a poco: vende a 97')
  es(def(FIJA), [...base, v(6, 93, 95, 90, 91)], '2@90→6@93', 'abre con un hueco por debajo: vende a la apertura, 93')
  // Sube y vuelve a caer: la fija sigue en 97; la que sube llega al mínimo de la 7 (102) y vende el 9.
  const vuelve = [...base, v(6, 99, 104, 98, 103), v(7, 103, 108, 102, 107), v(8, 107, 113, 106, 112), v(9, 111, 113, 105, 113), v(10, 112, 114, 96, 114)]
  es(def(FIJA), vuelve, '2@90→10@97', 'sube y vuelve a caer, orden fija: 97')
  es(def(SUBE), vuelve, '2@90→9@106', 'la que sube: el mínimo de la 8 (106)')
  // Cancelar si cierra por encima del cierre anterior: se cancela al cierre de la 6 (103 > 100) → el 10 ya no hay orden.
  es(def({ ...FIJA, cancelar: { c: 'cambioPrecio', p: { n: 1, lado: 'encima' } } }), vuelve, 'abierta', 'cancelada al recuperarse: no vende')
  // Otra señal con el mínimo más alto la sube; con uno más bajo, no la baja.
  const otra = [...base, v(6, 99, 104, 98, 103), v(7, 103, 105, 101, 102), v(8, 102, 104, 100.5, 104)]
  es(def(FIJA), otra, '2@90→8@101', 'otra señal con el mínimo más alto (101) sube la orden')
  // Con stops: vende el que esté más alto.
  const pct = (p) => ({ id: 'p', tipo: 'porcentaje', pct: p, motivo: 'stop' })
  es(def(FIJA, { stops: [pct(5)] }), [...base, v(6, 99, 100, 80, 85)], '2@90→6@97', 'stop en 85,50 y orden en 97: vende a 97')
  ok(corre(def(FIJA, { stops: [pct(5)] }), [...base, v(6, 99, 100, 80, 85)]).trades[0].exitReason === 'salida', 'y el motivo es el de la señal de venta')
  // El tope de velas vende a la apertura: va antes que la orden.
  es(def(FIJA, { salidas: [BAJA, { id: 't', tipo: 'tope', velas: 4, motivo: 'tiempo', precio: 'apertura' }] }), [...base, v(6, 99, 100, 90, 95)], '2@90→6@99', 'el tope de velas vende a la apertura (99), antes que la orden')
  // Igual que el stop «mínimo de la vela que cierra bajo la EMA», sobre 1.500 velas al azar (con semilla).
  let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647
  const largas = []; let c = 100
  for (let i = 0; i < 1500; i++) { const o = c * (1 + (az() - 0.5) * 0.02); c = o * (1 + (az() - 0.485) * 0.05); const f = new Date(Date.UTC(2015, 0, 1 + i)).toISOString().slice(0, 10); largas.push({ date: f, open: o, high: Math.max(o, c) * (1 + az() * 0.01), low: Math.min(o, c) * (1 - az() * 0.01), close: c, volume: 1e6 }) }
  const ema = (lado) => ({ c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado } })
  const conEma = (x) => ({ ...def(null), entrada: { senal: { c: 'cruza', de: ema('encima') }, orden: { tipo: 'apertura' } }, salidas: [], ...x })
  const ops = (r) => r.trades.map(t => [t.entryDate, t.entryPrice, t.exitDate, t.exitPrice].join())
  const A = ops(interpreta(conEma({ salidas: [{ ...BAJA, si: ema('debajo') }], ordenVenta: FIJA }), largas, {}, {}))
  const viejo = interpreta(conEma({ stops: [{ id: 'e', tipo: 'emaMinimo', periodo: 20, motivo: 'stop' }] }), largas, {}, {})
  const B = ops(viejo), dif = A.findIndex((x, i) => x !== B[i])
  ok(A.length > 20 && A.length === B.length && dif < 0, `mismas ventas que el stop «mínimo bajo la EMA»: ${A.length} y ${B.length} operaciones${dif < 0 ? '' : ` · primera distinta: ${A[dif]} / ${B[dif]}`}`)
  // Las tarjetas: ida y vuelta, frases, validación y diagnóstico.
  const d0 = def(null), d1 = T.ponModoVenta(d0, 'minimo')
  ok(JSON.stringify(T.ponModoVenta(d1, 'apertura')) === JSON.stringify(d0), 'volver a la apertura deja la definición igual que estaba')
  ok(!validaDefinicion(d1, {}).length && validaDefinicion({ ...d0, ordenVenta: { tipo: 'cierre' } }, {}).length === 1, `valida la orden y rechaza otra forma (${validaDefinicion(d1, {}).join(' ')})`)
  const dc = T.ponCancelarVenta(T.ponAjusteVenta(d1, 'soloSube'), { cond: T.CANCELAR_VENTA_DEFECTO, env: null })
  const l = T.leeOrdenVenta(dc)
  ok(l.ok && l.ajuste === 'soloSube' && l.cancelar?.cond.c === 'precioVsMedia', 'ajuste y cancelación, ida y vuelta')
  console.log('     ' + T.fraseOrdenVenta(dc, {})); console.log('     ' + fraseDefinicion(dc, {}))
  ok(!/vendo/i.test(T.fraseCompra(dc, {})) && T.fraseCompra(d0, {}) === 'Compro y vendo a la apertura de la vela siguiente a la señal.', `la frase de la compra: «${T.fraseCompra(dc, {})}»`)
  ok(/orden en el mínimo/.test(entraSale({ definition: d1, params: {} }).corta), 'el resumen de los planes lo dice')
  ok(JSON.stringify(diagnostico({ ...corre(def(FIJA), poco) }).bloques.find(b => b.id === 'embudo') ?? null) === 'null', 'las órdenes de venta no cuentan como señales de compra')
  const sv = interpreta(def(FIJA), base, {}, { senalVenta: true }).senalVenta
  ok(sv?.tipo === 'orden' && sv.precio === 97, `el aviso al cierre de la señal: ${JSON.stringify(sv)}`)
  console.log('     ' + fraseEstrategia('XYZ', 'Prueba', { entrada: false, salida: sv }, { al: 'Al cierre de hoy' }).texto)
  console.log(fallos ? `${fallos} fallos` : 'todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

// lib/replay/compraVende.js — «Compra» y «Vende» del Replay (docs/builder.md §481; boceto bocetos/replay-ordenes.html). PURO.
// Cada lado es una señal: { tipo: 'estrategia', id, def, params } | { tipo: 'condicion', filas } | { tipo: 'pasos', def } | null (vacío:
// esa señal ni se busca ni se marca). Se pueden mezclar: comprar con una estrategia y vender con una condición u otra estrategia.
//   · La misma estrategia en los dos lados: la estrategia entera, con sus velas.
//   · Estrategia + estrategia: la entrada (y los filtros) de la primera con los stops y las salidas de la segunda, con las velas del Replay.
//   · Con una condición: la señal es la vela en que PASA a cumplirse y se compra o se vende a la apertura siguiente.
//   · Solo «Compra»: con una estrategia, sus compras (la estrategia sigue vendiendo con lo suyo para saber cuándo vuelve a comprar).
// Todo empieza DE CERO el día en que empieza el Replay (desde): ni órdenes ni operaciones de antes.
// Devuelve { puntosCompra, puntosVenta (velas en que se pone o se mueve la orden), compras, ventas (velas en que se ejecuta), saltos (a dónde
// van «⏮ Señal» y «Señal ⏭»), entradas, salidas y operaciones (para «Ejecutar solo», lib/replay/motor.js) }.
// Ejemplo (23.6 en ^GSPC semanal, sin nada el 05/02/2018): puntos el 05, 12 y 19/02; compra el 26/02 a 2.757,37.
import { valoresDe, resuelve, activa } from '../editor/definicion'
import { entradasYSalidasEstrategia, saltosDe } from './senales'

const esEst = (s) => s?.tipo === 'estrategia' && !!s.def
export const mismaEstrategia = (a, b) => esEst(a) && esEst(b) && String(a.id) === String(b.id)
const leeParams = (p) => (typeof p === 'string' ? JSON.parse(p || '{}') : p || {})
const ENTRADA_LIBRE = { senal: { c: 'siempre', p: {} }, orden: { tipo: 'apertura' } }
const VACIA = { tipo: 'editor', formato: 1, motor: 1, parametros: { version: 1, lista: [], restricciones: [] }, entrada: ENTRADA_LIBRE, stops: [], salidas: [] }

// Los stops y las salidas de una estrategia con sus números ya puestos (sin parámetros), para montarlos en otra.
export function ventaResuelta(s) {
  const v = valoresDe(s.def, leeParams(s.params)), pon = (l) => (l || []).filter(x => activa(x.activa, v)).map(({ activa: _, ...x }) => resuelve(x, v))
  return { stops: pon(s.def.stops), salidas: pon(s.def.salidas), ordenVenta: s.def.ordenVenta ? resuelve(s.def.ordenVenta, v) : undefined, stopsModo: s.def.stopsModo }
}

// Dos condiciones: se compra y se vende a la vela siguiente (o al cierre de la misma, si las órdenes van al cierre).
function dosCondiciones(fechas, cs, vs, ejecucion) {
  const C = new Set(cs), V = new Set(vs), alCierre = ejecucion === 'cierre'
  const out = { puntosCompra: [], puntosVenta: [], compras: [], ventas: [] }
  let dentro = false, orden = null
  for (const f of fechas) {
    if (orden === 'compra') { dentro = true; out.compras.push(f) } else if (orden === 'venta') { dentro = false; out.ventas.push(f) }
    orden = null
    if (!dentro && C.has(f)) { out.puntosCompra.push(f); if (alCierre) { dentro = true; out.compras.push(f) } else orden = 'compra' }
    else if (dentro && V.has(f)) { out.puntosVenta.push(f); if (alCierre) { dentro = false; out.ventas.push(f) } else orden = 'venta' }
  }
  return out
}

export function senalesPar({ compra = null, venta = null }, { velas, fechasDe, referencias = {}, intervalo = null, diarias = null, desde = null, ejecucion = 'apertura' }) {
  if (!compra && !venta) return null
  const vacio = { puntosCompra: [], puntosVenta: [], compras: [], ventas: [], saltos: [], entradas: [], salidas: [] }
  const base = { velas, referencias, intervalo, diarias, desde }
  const fechas = (velas || []).filter(b => b && b.date && !b.enCurso).map(b => b.date)
  const dadas = (s) => (fechasDe(s) || []).filter(f => !desde || f >= desde)
  const entera = (s) => entradasYSalidasEstrategia({ def: s.def, params: s.params || {}, ...base })
  if (!compra) {
    if (!esEst(venta)) { const p = dadas(venta); return { ...vacio, puntosVenta: p, saltos: p, salidas: p } }
    const r = entera(venta)
    return { ...vacio, puntosVenta: r.puntosVenta, ventas: r.ventas, salidas: r.salidas, saltos: saltosDe({ puntosVenta: r.puntosVenta, operaciones: r.operaciones }, false, true) }
  }
  if (!venta) {
    if (!esEst(compra)) { const p = dadas(compra); return { ...vacio, puntosCompra: p, saltos: p, entradas: p } }
    const r = entera(compra)
    return { ...r, puntosVenta: [], ventas: [], salidas: [], saltos: saltosDe({ puntosCompra: r.puntosCompra, operaciones: r.operaciones }, true, false) }
  }
  if (mismaEstrategia(compra, venta)) return entera(compra)
  if (!esEst(compra) && !esEst(venta)) {
    const cs = dadas(compra), vs = dadas(venta), r = dosCondiciones(fechas, cs, vs, ejecucion)
    return { ...r, saltos: [...new Set([...r.puntosCompra, ...r.puntosVenta])].sort(), entradas: cs, salidas: vs }   // sin operaciones: el motor compra y vende con las señales
  }
  const vp = { ...(esEst(compra) ? leeParams(compra.params) : {}), intervalo: intervalo === 'semanal' ? 'semanal' : 'diario' }
  const sale = esEst(venta) ? ventaResuelta(venta) : { stops: [], salidas: [], ordenVenta: undefined, stopsModo: undefined }
  const revisa = esEst(compra) ? compra.def.entrada?.revisaSalidasEnLaVelaDeEntrada : venta.def.entrada?.revisaSalidasEnLaVelaDeEntrada
  const def = { ...(esEst(compra) ? compra.def : { ...VACIA, entrada: { ...ENTRADA_LIBRE, ...(revisa === undefined ? {} : { revisaSalidasEnLaVelaDeEntrada: revisa }) } }), ...sale }
  for (const k of ['ordenVenta', 'stopsModo']) if (def[k] === undefined) delete def[k]
  return entradasYSalidasEstrategia({ def, params: vp, ...base, fechasCompra: esEst(compra) ? null : dadas(compra), fechasVenta: esEst(venta) ? null : dadas(venta) })
}

// El dibujo de las dos señales juntas: las líneas de «Vende» que no estén ya en «Compra» (por su nombre).
export function graficoPar(a, b) {
  if (!a || !b) return a || b || null
  const hay = new Set((a.series || []).map(s => s.nombre))
  return { ...a, series: [...(a.series || []), ...(b.series || []).filter(s => !hay.has(s.nombre)).map(s => ({ ...s, clave: `v_${s.clave}` }))] }
}
// Las marcas: punto = vela en que se pone (o se mueve) la orden; flecha = vela en que se ejecuta. ver = { ordenes, ejecuciones }.
export const COLOR_COMPRA = '#c44dff', COLOR_VENTA = '#ff8a00'   // §483: más vivos (en claro, lib/tono/color.js)
// El punto va como texto: el círculo de lightweight-charts no baja de 9 píxeles.
const PUNTO = { size: 0, text: '●' }
// propias = tus marcas (marcasDe): si tú (o «Solo») compras o vendes en esa vela, basta con la tuya.
export function marcasPar(r, hoy, ver = {}, propias = []) {
  if (!r || r.error) return []
  const tuyas = new Set((propias || []).map(x => `${x.date}|${x.shape}`))
  const m = (l, position, shape, color, extra = {}) => (l || []).filter(f => f <= hoy).map(date => ({ date, position, shape, color, text: '', ...extra }))
  return [...(ver.ordenes === false ? [] : [...m(r.puntosCompra, 'aboveBar', 'circle', COLOR_COMPRA, PUNTO), ...m(r.puntosVenta, 'belowBar', 'circle', COLOR_VENTA, PUNTO)]),
    ...(ver.ejecuciones === false ? [] : [...m(r.compras, 'belowBar', 'arrowUp', COLOR_COMPRA), ...m(r.ventas, 'aboveBar', 'arrowDown', COLOR_VENTA)].filter(x => !tuyas.has(`${x.date}|${x.shape}`)))]
}
// «señal de compra · vende hoy»: lo que pasa en la vela de hoy.
export function textoHoyPar(r, hoy) {
  if (!r || r.error) return ''
  const t = [[r.compras, '▲ compra'], [r.ventas, '▼ vende'], [r.puntosCompra, '● señal de compra'], [r.puntosVenta, '● señal de venta']].filter(([l]) => (l || []).includes(hoy)).map(x => x[1])
  return t.length ? `hoy: ${t.join(' · ')}` : 'hoy, ninguna señal'
}

// lib/replay/orden.js — de lo que rellena Sergi en el panel del Replay a una ACCIÓN del motor (lib/replay/motor.js), con sus avisos.
// PURO. Docs: docs/builder.md §228.
//
// FORMULARIO: { lado: 1 | -1, mercado: true | false, entrada, stop, objetivo, modo: 'invertir' | 'arriesgar', pct }
// (números o null; entrada solo sin «a mercado»). «ahora» = el cierre de la vela de hoy (la que ves).
import { claseDe } from './motor'
import { ddPctDeOperacion } from '../ddOperacion'

const num = (x) => (x === '' || x == null ? null : Number(String(x).replace(',', '.')))
const ok = (x) => Number.isFinite(x) && x > 0

export function compruebaOrden(f, ahora) {
  const entrada = f.mercado ? null : num(f.entrada), stop = num(f.stop), objetivo = num(f.objetivo), pct = num(f.pct)
  const largo = f.lado > 0, ref = f.mercado ? ahora : entrada
  if (!f.mercado && !ok(entrada)) return { error: 'Falta el precio de entrada (o elige «a mercado»).' }
  if (stop != null && !ok(stop)) return { error: 'El stop tiene que ser un precio mayor que 0.' }
  if (objetivo != null && !ok(objetivo)) return { error: 'El objetivo tiene que ser un precio mayor que 0.' }
  if (stop != null && (largo ? stop >= ref : stop <= ref)) return { error: largo ? 'En una compra el stop va por debajo de la entrada.' : 'En un corto el stop va por encima de la entrada.' }
  if (objetivo != null && (largo ? objetivo <= ref : objetivo >= ref)) return { error: largo ? 'En una compra el objetivo va por encima de la entrada.' : 'En un corto el objetivo va por debajo de la entrada.' }
  if (!MODOS_REPARTO.includes(f.modo) && (!ok(pct) || pct > 100)) return { error: 'El % tiene que estar entre 0 y 100.' }
  if (f.modo === 'arriesgar' && stop == null) return { error: 'Para arriesgar un % hace falta un stop.' }
  const sigue = sigueDe(f)   // §252: el stop que sigue al precio (solo si hay uno)
  return { orden: { lado: largo ? 1 : -1, entrada, clase: entrada == null ? null : claseDe(f.lado, entrada, ahora), stop, objetivo, tam: MODOS_REPARTO.includes(f.modo) ? tamDe(f) : { modo: f.modo === 'arriesgar' ? 'arriesgar' : 'invertir', pct }, ...(sigue ? { sigue } : {}) } }
}

// §295: el tamaño del formulario: invertir / arriesgar un %, o un modo de asignación del Backtesting (con varios valores).
export const MODOS_REPARTO = Object.freeze(['compartido', 'concentrado', 'slots', 'sizing'])
export function tamDe(f) {
  const m = f?.modo
  if (m === 'compartido' || m === 'slots') return { modo: m }
  if (m === 'concentrado') return { modo: m, max: Math.max(1, Math.floor(num(f.maxPos) || 4)) }
  if (m === 'sizing') return { modo: m, riesgo: num(f.riesgo) || 1, maxCartera: num(f.maxCartera) || 25, maxRiesgo: num(f.maxRiesgo) || 6, stopAsumido: num(f.stopAsumido) || 8 }
  return { modo: m === 'arriesgar' ? 'arriesgar' : 'invertir', pct: num(f?.pct) || 20 }
}
const TEXTO_REPARTO = { compartido: 'capital compartido', concentrado: 'capital concentrado', slots: 'slots iguales', sizing: 'Position Sizing' }
// §252: el stop que sigue al precio del formulario, o null. { tipo, n, k } (los que no use ese tipo se ignoran).
export function sigueDe(f) { const tipo = f?.sigueTipo; if (!tipo || tipo === 'no') return null; return { tipo, n: num(f.sigueN), k: num(f.sigueK) } }
// §252: lo que usa «Ejecutar solo» de los valores por defecto, en el momento de encenderlo (o de cambiarlos con él encendido).
export function configAuto(f) {
  const ms = f.stopModo || (num(f.stopPct) != null ? 'pct' : 'marco'), mo = f.tpModo || (num(f.rr) != null ? 'rr' : 'marco')
  return { tam: tamDe(f), stop: ms === 'pct' ? { modo: 'pct', pct: num(f.stopPct) } : ms === 'atr' ? { modo: 'atr', k: num(f.stopAtr) || 2 } : { modo: 'no' },
    rr: mo === 'rr' ? num(f.rr) : null, sigue: sigueDe(f) }
}
// La acción que se añade al estado (con la fecha de hoy y un id nuevo).
export function nuevaAccion(estado, simbolo, orden) {
  const id = (estado.acciones || []).reduce((m, a) => Math.max(m, a.id || 0), 0) + 1
  return { fecha: estado.hoy, simbolo, tipo: 'orden', id, ...orden }
}

// Cómo se lee una orden, en una línea: «Compra a mercado · invertir 20 % · stop 98,00 · objetivo 108,00».
const eur = (x) => Number(x).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })
export function textoOrden(o) {
  const que = o.lado > 0 ? 'Compra' : 'Corto'
  const como = o.entrada == null ? 'a mercado' : `${o.clase === 'limite' ? 'límite' : 'stop'} a ${eur(o.entrada)}`
  const tam = TEXTO_REPARTO[o.tam?.modo] || (o.tam?.modo === 'arriesgar' ? `arriesgar ${o.tam.pct} %` : `invertir ${o.tam?.pct} %`)
  return [`${que} ${como}`, tam, o.stop != null ? `stop ${eur(o.stop)}` : null, o.objetivo != null ? `objetivo ${eur(o.objetivo)}` : null].filter(Boolean).join(' · ')
}

// Marcas para el gráfico (customMarkers de CandleChart): ▲ compra / ▼ corto en la entrada y un punto verde o rojo en la salida.
// §234: la etiqueta «#n ±x %» ya no va en el punto: la pone el gráfico en su caja, con la línea de la entrada a la salida (tradesDe).
export function marcasDe(r) {
  const m = []
  for (const o of r.operaciones) {
    m.push({ date: o.fechaEntrada, position: o.lado > 0 ? 'belowBar' : 'aboveBar', shape: o.lado > 0 ? 'arrowUp' : 'arrowDown', color: '#58a6ff', text: `#${o.num}` })
    m.push({ date: o.fechaSalida, position: o.lado > 0 ? 'aboveBar' : 'belowBar', shape: o.lado > 0 ? 'arrowDown' : 'arrowUp', color: o.resultado > 0 ? '#3fb950' : '#f85149', text: '' })   // §481: flecha, no punto (los puntos son de las señales)
  }
  for (const [, p] of Object.entries(r.posiciones)) m.push({ date: p.fecha, position: p.lado > 0 ? 'belowBar' : 'aboveBar', shape: p.lado > 0 ? 'arrowUp' : 'arrowDown', color: '#58a6ff', text: `#${p.num}` })
  return m.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

// §234: las operaciones CERRADAS de un valor como las del gráfico de la Watchlist (prop trades de CandleChart): la línea verde o roja de la
// entrada a la salida y la caja «#n ±x %» (con el número de la operación en el Replay, aunque hayas quitado alguna).
// §482: con capital (lo invertido al entrar y lo que quedó, con comisiones), días y, con las velas, la caída de la operación: lo que enseña la caja
// entera («All»), igual que en la Watchlist.
export const tradesDe = (r, simbolo, velas = null) => (r?.operaciones || []).filter(o => o.simbolo === simbolo && o.fechaSalida)
  .map(o => ({ num: o.num, entryDate: o.fechaEntrada, exitDate: o.fechaSalida, entryPrice: o.precioEntrada, exitPrice: o.precioSalida, pnlPct: o.pct, lado: o.lado,
    capIni: o.acciones * o.precioEntrada, capFin: o.acciones * o.precioEntrada + o.resultado, dias: Math.round((new Date(o.fechaSalida.slice(0, 10)) - new Date(o.fechaEntrada.slice(0, 10))) / 864e5),
    ddOperacion: velas && o.lado > 0 ? ddPctDeOperacion({ entryDate: o.fechaEntrada, exitDate: o.fechaSalida, entryPrice: o.precioEntrada, exitPrice: o.precioSalida }, velas) : null }))

// Lo que hará una orden en un precio, en palabras: «Orden límite: compra si baja hasta 95,00 (ahora 100,00)».
export function explicaPrecio(lado, entrada, ahora) {
  const e = num(entrada)
  if (!ok(e) || !ok(ahora)) return null
  const clase = claseDe(lado, e, ahora), largo = lado > 0
  const que = largo ? 'compra' : 'vende en corto', mov = (clase === 'limite') === largo ? 'baja' : 'sube'
  return `Orden ${clase === 'limite' ? 'límite' : 'stop'}: ${que} si ${mov} hasta ${eur(e)} (ahora ${eur(ahora)})`
}

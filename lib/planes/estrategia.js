// lib/planes/estrategia.js — la pieza «estrategia» de un plan (P8, versión «una acción»; docs/planes-inversion.md §10 y
// docs/builder.md §47): las OPERACIONES de una estrategia de tarjetas en un valor y los precios con que las ejecuta el plan. Puro.
//
// LAS OPERACIONES SON LAS DEL PASO 1 Y EL PASO 2: las velas DIARIAS del valor (solo las cerradas), el calentamiento que pide la regla
// antes del periodo y nada después de su última vela (lib/fotoEstrategia.js preparaPeriodo, el mismo intérprete y las mismas referencias
// del filtro de mercado), las que ENTRAN en el periodo (una que viene del calentamiento no cuenta, y mientras dura la estrategia no
// puede volver a entrar), y el precio de cada entrada y salida ajustado a su vela como en «Backtest de un valor» (lib/precioEnVela.js:
// fuera de [mínimo, máximo], a la apertura). La que sigue abierta al final no tiene salida: el plan la valora al cierre.
// Precios del valor SIN dividendos, como el paso 1. Con apalancamiento 2 o 3, un sintético diario sobre el valor como los del QQQ
// (lib/etfSintetico.js, con su comisión y su ajuste): el precio de una entrada o salida p dentro de la vela t es el cierre del
// sintético en t − 1 × (1 + k × (p / cierre del valor en t − 1 − 1)), así que a la apertura es la apertura del sintético; al cierre,
// su cierre (con el coste del día).
import { preparaPeriodo, tickersDe } from '../fotoEstrategia'
import { esCompraYMantiene } from '../operacionesPorFiltro'
import { valoresDe, validaDefinicion } from '../editor/definicion'
import { escribeFiltro, leeFiltro } from '../builder/tarjetas'
import { esDefinicionEditor } from '../editor/fuente'
import { ajustaPreciosAVela } from '../precioEnVela'
import { soloCerradas } from '../sesion'
import { construyeSintetico } from '../etfSintetico'
import SINTETICOS from '../etfSinteticos.json'
import { DONDE, validaLista } from './lista'
import { semanalesDesdeDiarias, lunesDeSemana } from '../velasSemanales'
import { simbolosOciosoRegla } from './ociosoRegla'

export const APALANCAMIENTOS = [1, 2, 3]
export const MODOS_APORTACION = ['espera', 'compra']
// §145: las velas con que el PLAN calcula la estrategia (sus indicadores, señales y stops): las diarias o las semanas hechas con ellas.
// Sin el campo, diarias (todos los planes guardados hasta V9.1206).
export const VELAS_PLAN = ['diarias', 'semanales']
export const velasDePieza = (x) => x?.velas === 'semanales' ? 'semanales' : 'diarias'
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }
// §150: LOS FILTROS DEL PLAN. La pieza puede llevar filtros: { propios?: false, filas: [{ quien, si, velas? }] }:
//   · filas: filas de filtro añadidas en el plan (cualquier condición del catálogo sobre «valor» o sobre un símbolo; velas: 'semanal'
//     = mirada en semanas aunque el plan vaya en velas diarias). Se suman a la regla como filtrosExtra (lib/editor/interprete.js §149):
//     forman parte de la señal, igual que «Solo opero cuando…» del paso 1.
//   · propios: false = los filtros que la estrategia trae de fábrica (su «Solo opero cuando…») NO se aplican en este plan.
// El plan calcula con la ESTRATEGIA EFECTIVA: la foto guardada + esos cambios. Sin el campo (o sin cambios), es la definición de la
// foto, el MISMO objeto: nada cambia. Con el plan en velas semanales todas las filas son semanales de por sí (se quita la marca).
export const filtrosDePieza = (x) => ({ propios: x?.filtros?.propios !== false, filas: Array.isArray(x?.filtros?.filas) ? x.filtros.filas : [] })
export const cambiaFiltros = (x) => { const f = filtrosDePieza(x); return !f.propios || f.filas.length > 0 }
// ¿Se pueden separar los filtros propios de la regla? (los de una estrategia hecha con las tarjetas, sí)
export const propiosSeparables = (def) => { try { return leeFiltro(def).ok } catch (_) { return false } }
export const tieneFiltrosPropios = (def) => { try { return leeFiltro(def).filas.length > 0 || !!def?.filtroMercado } catch (_) { return !!def?.filtroMercado } }
export function definicionEfectiva(x) {
  const def = x?.estrategia?.definition
  if (!def || !cambiaFiltros(x)) return def
  const f = filtrosDePieza(x), sem = velasDePieza(x) === 'semanales'
  let out = def
  if (!f.propios && propiosSeparables(def)) { out = escribeFiltro(def, []); if (out.filtrosExtra !== undefined) { out = { ...out }; delete out.filtrosExtra } }
  if (f.filas.length) out = { ...out, filtrosExtra: [...(out.filtrosExtra || []), ...f.filas.map(r => ({ quien: r?.quien, si: r?.si, ...(r?.velas === 'semanal' && !sem ? { velas: 'semanal' } : {}) }))] }
  return out
}
const simboloOk = (s) => typeof s === 'string' && /^[A-Za-z0-9.^=-]{1,15}$/.test(s) && !['LIQUIDEZ', 'ETF'].includes(s)

// Los errores de una pieza «estrategia» (sin el id ni el peso, que valida el plan).
export function validaPiezaEstrategia(x) {
  const e = []
  if (!x?.estrategia || typeof x.estrategia !== 'object' || !esDefinicionEditor(x.estrategia.definition)) e.push('la estrategia tiene que ser una de tarjetas (su foto: { id, name, definition, params }).')
  if (!x?.activo && x?.donde !== 'lista') e.push('falta elegir el valor en «Valores · dónde se aplica».')
  else if (x?.donde !== 'lista' && !simboloOk(x?.activo)) e.push('el activo de la estrategia tiene que ser un símbolo de la caché.')
  if (!(x?.ocioso === 'LIQUIDEZ' || simboloOk(x?.ocioso))) e.push('el dinero ocioso: LIQUIDEZ o un símbolo de la caché.')
  else if (x.ocioso === x.activo) e.push('el dinero ocioso no puede ser el mismo activo de la estrategia.')
  if (x?.aportacionDentro != null && !MODOS_APORTACION.includes(x.aportacionDentro)) e.push('las aportaciones con una operación abierta: «espera» o «compra».')
  if (x?.apalancamiento != null && !APALANCAMIENTOS.includes(x.apalancamiento)) e.push('el apalancamiento: 1, 2 o 3.')
  if (x?.velas != null && !VELAS_PLAN.includes(x.velas)) e.push('las velas: diarias o semanales.')
  if (x?.filtros != null) {   // §150
    const f = x.filtros
    if (typeof f !== 'object' || Array.isArray(f) || (f.propios !== undefined && typeof f.propios !== 'boolean') || (f.filas !== undefined && !Array.isArray(f.filas))) e.push('los filtros del plan: { propios, filas }.')
    else if (esDefinicionEditor(x?.estrategia?.definition)) {
      if (f.propios === false && !propiosSeparables(x.estrategia.definition)) e.push('los filtros propios de esta estrategia no se pueden separar de su regla: no se pueden apagar en el plan.')
      else e.push(...validaDefinicion(definicionEfectiva(x), params(x.estrategia.params)).map(m => `la estrategia con los filtros del plan: ${m}`))
    }
  }
  // §80: «Una lista» (lib/planes/lista.js). Sin `donde`, una acción, como siempre.
  if (x?.donde != null && !DONDE.includes(x.donde)) e.push('dónde se aplica: una acción o una lista.')
  if (x?.donde === 'lista') e.push(...validaLista(x.lista))
  return e
}
// §452: la pieza que COMPRA LA LISTA ENTERA y la mantiene, siguiéndola: tu estrategia «Buy&Hold» (se decide por su regla) con una lista a mano, una vista
// del screener o el Nasdaq-100 entero (§453) y sin filtros. No reparte entre señales: el motor hace lo mismo que su referencia «Buy&Hold de la vista (sigue la lista)» (§277, §95).
export const mantieneLista = (x) => x?.tipo === 'estrategia' && x.donde === 'lista' && esCompraYMantiene(x.estrategia?.definition) && !cambiaFiltros(x)
  && ((x.lista?.universo || 'manual') === 'manual' || /^(vista:\d+|ndx_todo|sp500_todo)$/.test(x.lista.universo)) && !(x.lista?.filtros || []).some(f => f.activo)
export const apalancamientoDe = (x) => x?.apalancamiento || 1
// El símbolo de lo que se tiene DENTRO de una operación (el valor, o su sintético: «AAPL×2»).
export const simboloDentro = (x) => apalancamientoDe(x) > 1 ? `${x.activo}×${apalancamientoDe(x)}` : x.activo
// Los símbolos cuyas velas necesita una pieza: el valor, el ocioso (salvo liquidez) y los índices de su regla.
export const simbolosDe = (x) => [...new Set([x.activo, ...(x.ocioso && x.ocioso !== 'LIQUIDEZ' ? [x.ocioso] : []), ...tickersDe(definicionEfectiva(x)), ...simbolosOciosoRegla(x)].filter(Boolean))]   // §452: con una lista, activo va vacío · §203: y los de la regla del ocioso

// ── Cachés por juego de datos (los inicios rodantes y las referencias repiten las mismas cuentas) ──
const CACHE = new WeakMap()
const cacheDe = (datos) => { let c = CACHE.get(datos); if (!c) { c = { ops: new Map(), series: new Map() }; CACHE.set(datos, c) } return c }
const velasDe = (datos, s) => {
  const xs = datos.velas?.[s]
  if (!xs?.length) throw new Error(`Faltan las velas de ${s}.`)
  return soloCerradas(xs)
}

// Las operaciones de la pieza en [desde, hasta]: { ops: [{ entryDate, entryPrice, exitDate, exitPrice, exitReason }],
// calentamiento: { pedidas, reales } }.
export function operacionesDe(x, datos, desde, hasta) {
  const sem = velasDePieza(x) === 'semanales'
  const c = cacheDe(datos), clave = JSON.stringify([...(sem ? [x.activo, x.estrategia, desde, hasta, 'semanales'] : [x.activo, x.estrategia, desde, hasta]), ...(cambiaFiltros(x) ? [x.filtros] : [])])
  if (c.ops.has(clave)) return c.ops.get(clave)
  const def = definicionEfectiva(x), v = valoresDe(def, params(x.estrategia.params))   // §150: con los filtros del plan
  // §145: con velas semanales, las semanas se hacen con las diarias HASTA el último día del plan (la última semana no mira más allá).
  const diarias = sem ? velasDe(datos, x.activo).filter(b => b.date <= hasta) : null
  const aVelas = (xs) => sem ? semanalesDesdeDiarias(xs.filter(b => b.date <= hasta)) : xs
  const referencias = Object.fromEntries(tickersDe(def).map(t => [t, aVelas(velasDe(datos, t))]))
  const pp = preparaPeriodo({ def, valores: v, velasValor: sem ? semanalesDesdeDiarias(diarias) : velasDe(datos, x.activo), referencias, desde, hasta, intervalo: sem ? 'semanal' : 'diario' })
  if (!pp.bars.length) throw new Error(`No hay velas de ${x.activo} entre ${desde} y ${hasta}.`)
  const d0 = pp.corte.periodo[0].date, ultima = pp.bars[pp.bars.length - 1].date
  const crudas = pp.reales.filter(t => t.entryDate >= d0 && t.entryDate <= ultima)
    .map(t => ({ entryDate: t.entryDate, entryPrice: t.entryPrice, exitDate: t.exitDate || null, exitPrice: t.exitDate ? t.exitPrice : null, exitReason: t.exitDate ? (t.exitReason ?? null) : null }))
  const enVela = ajustaPreciosAVela(crudas, pp.bars).map(t => ({ entryDate: t.entryDate, entryPrice: t.entryPrice, exitDate: t.exitDate, exitPrice: t.exitPrice, exitReason: t.exitReason }))
  const ops = enSesiones(sem ? enSuDia(enVela, diarias, def.entrada?.orden?.tipo === 'cierre') : enVela, datos.fechas)   // §490
  const r = { ops, calentamiento: { pedidas: pp.nCal, reales: pp.corte.calentamientoReal } }
  c.ops.set(clave, r)
  return r
}

// §490: el plan se lleva por SESIONES de la bolsa de EE. UU., y un valor puede operar otros días (Bitcoin, en fin de semana; una bolsa
// europea, en un festivo de allí). Una compra o una venta de un día sin sesión pasa a la sesión siguiente A SU PRECIO, el de verdad: el
// sábado se vende a 100 → el lunes el plan tiene ese dinero, vendido a 100. Se guarda su día (realEntrada, realSalida). Lo que no tiene
// sesión siguiente: una compra no ha ocurrido; una venta, sigue abierta. Si todas caen en sesión, la misma lista.
export function enSesiones(ops, fechas) {
  const hay = new Set(fechas), sig = (f) => { let a = 0, b = fechas.length; while (a < b) { const m = (a + b) >> 1; if (fechas[m] > f) b = m; else a = m + 1 } return fechas[a] ?? null }
  if (!ops.some(t => !hay.has(t.entryDate) || (t.exitDate && !hay.has(t.exitDate)))) return ops
  return ops.flatMap(t => {
    const x = { ...t }
    if (!hay.has(t.entryDate)) { x.entryDate = sig(t.entryDate); x.realEntrada = t.entryDate; if (!x.entryDate) return [] }
    if (t.exitDate && !hay.has(t.exitDate)) { x.exitDate = sig(t.exitDate); if (x.exitDate) x.realSalida = t.exitDate; else { x.exitDate = null; if ('exitPrice' in x) x.exitPrice = null } }
    return [x]
  })
}

// §145: las operaciones nacidas de velas SEMANALES (fechadas en el lunes de su semana), situadas en el DÍA en que ocurren, porque el
// dinero del plan se lleva día a día. La semana manda en el precio (es el de la vela semanal: el mismo del paso 1 en semanal):
//   · al precio de apertura de la semana → la primera sesión de la semana, a su apertura;
//   · compra «al cierre» de la vela de la señal → la última sesión de la semana, a su cierre;
//   · a un nivel (orden de compra o stop) → la primera sesión de la semana cuyo rango [mínimo, máximo] contiene ese precio; si el
//     precio queda en el hueco entre dos sesiones (se saltó de un día para otro), la sesión que abre al otro lado, a SU apertura (un
//     precio tiene que haber existido en su vela: lib/precioEnVela.js).
// La salida de una operación nunca queda antes de su entrada (si caen en la misma semana, se busca desde el día de la entrada).
const TOL_DIA = 1e-6
export function diaDeLaSemana(dias, p, { alCierre = false, desde = 0 } = {}) {
  if (!dias?.length) return null
  const ult = dias.length - 1
  if (alCierre) return { date: dias[ult].date, precio: dias[ult].close, j: ult }
  if (desde === 0 && Math.abs(p - dias[0].open) <= TOL_DIA) return { date: dias[0].date, precio: dias[0].open, j: 0 }
  for (let j = desde; j <= ult; j++) {
    const d = dias[j]
    if (p >= d.low - TOL_DIA && p <= d.high + TOL_DIA) return { date: d.date, precio: p, j }
    if (j > 0 && ((dias[j - 1].high < p && p < d.low) || (dias[j - 1].low > p && p > d.high))) return { date: d.date, precio: d.open, j }
  }
  // El precio no está en estos días (con un valor no pasa: está dentro de la vela semanal; con lista, §146, sí: la última semana del
  // plan puede seguir después de su último día): el último día, a su cierre, y se dice (aprox).
  return { date: dias[ult].date, precio: dias[ult].close, j: ult, aprox: true }
}
// §146: los candidatos de una LISTA nacidos de velas SEMANALES (los de /api/multibacktest con intervalo «semanal»: fechados en el lunes
// de su semana, con las velas semanales de cada valor), llevados al día a día del plan con las velas DIARIAS de cada valor
// (diariasDe: { símbolo: velas }): fechas, aperturas y cierres pasan a ser los de cada día (el dinero se valora cada día) y cada
// candidato se sitúa en su día con las reglas de diaDeLaSemana. Además:
//   · el cierre «virtual» de lo que sigue abierto al final va al ÚLTIMO día del valor dentro del plan, a su cierre (el Backtesting lo
//     cierra al cierre de su última semana, que puede acabar después del último día del plan);
//   · una salida cuyo precio no se dio hasta el último día del plan (ocurre después): igual, el último día a su cierre;
//   · una entrada de la última semana cuyo precio no se dio hasta el último día del plan no ha ocurrido: fuera;
//   · una entrada nunca queda antes de la salida anterior de ese valor (si caen en la misma semana, se busca desde ese día).
// La puntuación y la puerta de cada candidato (el orden y el filtro del reparto) no se tocan: son las del Backtesting semanal.
export function listaEnSuDia(lista, diariasDe, { hasta, alCierre = false } = {}) {
  const ultSemana = lunesDeSemana(hasta)
  const activos = lista.activos.map(ac => {
    const dias = soloCerradas(diariasDe?.[ac.symbol] || []).filter(b => b.date <= hasta && b.close != null)
    if (!dias.length) throw new Error(`Faltan las velas diarias de ${ac.symbol}.`)
    const semanas = new Map()
    for (const b of dias) { const l = lunesDeSemana(b.date); if (!semanas.has(l)) semanas.set(l, []); semanas.get(l).push(b) }
    const ult = dias[dias.length - 1], alFinal = { date: ult.date, precio: ult.close }
    const candidatos = []
    let previa = null   // la última salida situada: { semana, j }
    for (const t of ac.candidatos || []) {
      const e = diaDeLaSemana(semanas.get(t.entryDate), t.entryPx, { alCierre, desde: previa && previa.semana === t.entryDate ? previa.j : 0 })
      if (!e || (e.aprox && t.entryDate === ultSemana)) continue
      const s = t._virtualClose ? alFinal : (diaDeLaSemana(semanas.get(t.exitDate), t.exitPx, { desde: t.exitDate === t.entryDate ? e.j : 0 }) || alFinal)
      candidatos.push({ ...t, entryDate: e.date, entryPx: e.precio, exitDate: s.date, exitPx: s.precio })
      previa = s.j != null ? { semana: t.exitDate, j: s.j } : null
    }
    return { ...ac, fechas: dias.map(b => b.date), abre: dias.map(b => b.open), cierra: dias.map(b => b.close), candidatos }
  })
  return { ...lista, activos }
}
export function enSuDia(ops, diarias, entradaAlCierre = false) {
  const semanas = new Map()
  for (const b of diarias) { const l = lunesDeSemana(b.date); if (!semanas.has(l)) semanas.set(l, []); semanas.get(l).push(b) }
  return ops.map(t => {
    const e = diaDeLaSemana(semanas.get(t.entryDate), t.entryPrice, { alCierre: entradaAlCierre })
    if (!e) throw new Error(`No hay velas diarias en la semana del ${t.entryDate}.`)
    const s = t.exitDate ? diaDeLaSemana(semanas.get(t.exitDate), t.exitPrice, { desde: t.exitDate === t.entryDate ? e.j : 0 }) : null
    if (t.exitDate && !s) throw new Error(`No hay velas diarias en la semana del ${t.exitDate}.`)
    return { entryDate: e.date, entryPrice: e.precio, exitDate: s ? s.date : null, exitPrice: s ? s.precio : null, exitReason: t.exitReason }
  })
}

// Una serie de velas llevada a las fechas del plan: { open, close } por día; un día sin vela repite el cierre anterior (solo para
// valorar; ninguna operación cae en un día sin vela). null antes de la primera.
export function alinea(velas, fechas) {
  const porFecha = new Map(velas.map(v => [v.date, v]))
  let prev = null
  return fechas.map(f => { const v = porFecha.get(f); if (v) { prev = v.close; return { open: v.open, close: v.close } } return prev == null ? null : { open: prev, close: prev } })
}
// La serie (alineada a las fechas del plan) de un símbolo de la pieza: el valor, su sintético «AAPL×k» o el ocioso.
// QQQ y SPY, los de rentabilidad total del plan; el resto, sus velas tal cual.
export function serieDe(simbolo, datos) {
  if (simbolo === 'QQQ') return datos.qqq
  if (simbolo === 'SPY') return datos.spy
  const c = cacheDe(datos)
  if (c.series.has(simbolo)) return c.series.get(simbolo)
  const m = /^(.+)×([23])$/.exec(simbolo)
  const s = m ? alinea(sinteticoDe(m[1], Number(m[2]), datos).velas, datos.fechas) : alinea(velasDe(datos, simbolo), datos.fechas)
  c.series.set(simbolo, s)
  return s
}
// El sintético ×k de un valor (todas sus velas), con el precio equivalente de un precio del valor dentro de una vela.
export function sinteticoDe(activo, k, datos) {
  const c = cacheDe(datos), clave = `sint|${activo}|${k}`
  if (c.series.has(clave)) return c.series.get(clave)
  const base = velasDe(datos, activo), velas = construyeSintetico(base, { k, comision: SINTETICOS.comision[k], ajuste: SINTETICOS.ajuste[k] })
  const idx = new Map(base.map((v, t) => [v.date, t]))
  const equivalente = (date, p) => {
    const t = idx.get(date)
    if (t == null) throw new Error(`${activo} no tiene vela el ${date}.`)
    if (p === base[t].close) return velas[t].close
    if (t === 0) return velas[0].open * p / base[0].open
    return velas[t - 1].close * (1 + k * (p / base[t - 1].close - 1))
  }
  const r = { velas, equivalente }
  c.series.set(clave, r)
  return r
}
// El precio al que el plan ejecuta una entrada o una salida de la pieza (el del valor o su equivalente en el sintético).
export function precioOperacion(x, datos, date, p) {
  const k = apalancamientoDe(x)
  return k > 1 ? sinteticoDe(x.activo, k, datos).equivalente(date, p) : p
}
// ¿La salida fue a la apertura de su vela? (el ocioso se compra entonces a la apertura; si no, al cierre).
export function salidaAlAbrir(x, datos, t) {
  if (t.realSalida) return true   // §490: vendida antes de esa sesión: el dinero ya está a su apertura
  const v = velasDe(datos, x.activo).find(b => b.date === t.exitDate)
  return !!v && t.exitPrice === v.open
}
// §341: ¿la entrada fue a la apertura de su vela? (si no, fue con una orden dentro del día: una rotura, un stop, al cierre).
export function entradaAlAbrir(x, datos, t) {
  if (t.realEntrada) return true   // §490: comprada antes de esa sesión: se sabe a su apertura
  const v = velasDe(datos, x.activo).find(b => b.date === t.entryDate)
  return !!v && t.entryPrice === v.open
}

// La curva de la estrategia SOLA (sin el ocioso: fuera de operación, el dinero quieto; sin flujos, costes ni impuestos), por día del
// plan de i0 a i1, empezando en 1 a la apertura de i0: para las peores caídas (lib/planes/descorrelacion.js).
export function curvaSola(ops, serie, idx, i0, i1) {
  const out = []
  let val = 1, u = 0, dentro = false, k = 0
  for (let i = i0; i <= i1; i++) {
    for (;;) {
      const t = ops[k]
      if (!t) break
      if (dentro && t.exitDate && idx[t.exitDate] === i) { val = u * t.pxSalida; u = 0; dentro = false; k++; continue }
      if (!dentro && idx[t.entryDate] === i) { u = val / t.pxEntrada; dentro = true; if (!t.exitDate) break; continue }
      break
    }
    out.push(dentro ? u * serie[i].close : val)
  }
  return out
}

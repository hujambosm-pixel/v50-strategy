// lib/planes/evalua.js — un plan y sus REFERENCIAS con los mismos flujos, y los inicios rodantes (docs/planes-inversion.md,
// §3–§4, decisiones 6–8). Puro.
//
// Referencias (decisión 7): el MISMO dinero, en las mismas fechas, con los mismos costes e impuestos y la misma liquidación
// final, metido en: QQQ (comprar y mantener), SPY, 50 % QQQ + 50 % del ETF del plan con rebalanceo anual (la pieza base sin
// reglas: dice cuánto aportan las reglas) y liquidez al 0 % (lo aportado). Se ejecutan con el mismo motor (lib/planes/plan.js),
// así que la comparación es exacta: solo cambian las piezas.
// Veredicto (decisión 6): por TWR NETO (tras costes e impuestos, liquidando al final) frente a cada referencia. La TIR se da
// siempre, solo informativa. El criterio oficial de un lote de planes queda para cuando se decida dónde viven (decisión 10).
// Con una pieza «estrategia» (P8, versión «una acción»; docs/builder.md §47), dos referencias más: el MISMO plan con el dinero ocioso
// en liquidez (¿aporta algo el ocioso?) y el mismo dinero a comprar y mantener el valor de la estrategia (sin apalancar); y, con
// detalle, las 5 peores caídas de la estrategia sola frente al ocioso (lib/planes/descorrelacion.js). Los planes sin esa pieza
// tienen las referencias y la respuesta de siempre.
import { ejecutaPlan, usaEtf, esBloques, esBloque, esSueltas } from './plan'
import { medidasPlan } from './medidas'
import { descorrelacion } from './descorrelacion'
import { reglaMezcla } from '../lotesLab'
import { sinReglaOcioso } from './ociosoRegla'
import { mantieneLista } from './estrategia'
import { planParaMotor } from './cartera'   // §326

const base = (plan, piezas) => ({ ...plan, piezas, reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } } })
export function referenciasDe(plan0, { conEtf = !!plan0?.etf } = {}) {
  const plan = planParaMotor(plan0) || plan0   // §326
  const out = [
    { id: 'QQQ', nombre: 'Lo mismo a QQQ (comprar y mantener)', plan: base(plan, [{ id: 'ref', tipo: 'activo', activo: 'QQQ', peso: 1 }]) },
    { id: 'SPY', nombre: 'Lo mismo a SPY (comprar y mantener)', plan: base(plan, [{ id: 'ref', tipo: 'activo', activo: 'SPY', peso: 1 }]) },
  ]
  if (conEtf) out.push({ id: 'MEZCLA', nombre: `Lo mismo a 50 % QQQ + 50 % ${plan.etf} (rebalanceo anual)`, plan: base(plan, [{ id: 'ref', tipo: 'cartera', regla: reglaMezcla(50, 'anual'), peso: 1 }]) })
  out.push({ id: 'LIQUIDEZ', nombre: 'Lo mismo en liquidez (0 %)', plan: base(plan, [{ id: 'ref', tipo: 'activo', activo: 'LIQUIDEZ', peso: 1 }]) })
  const est = (plan.piezas || []).find(x => x.tipo === 'estrategia'), mant = plan.piezas?.length === 1 && mantieneLista(est)   // §452: el plan YA es comprar y mantener la lista: esas dos filas serían él mismo
  // §185: con varios bloques, el mismo plan con el ocioso en liquidez sí (es de la cuenta: el mismo en todos); comprar y mantener «el valor»
  // o «la lista», no (cada bloque tiene los suyos).
  if (esBloques(plan)) {   // §196: también con bloques «Con pesos»
    // §204: con la regla del ocioso, el MISMO plan con el ocioso siempre en su símbolo (sin la regla): ¿aporta algo la regla?
    if (plan.piezas.some(x => x.ociosoRegla)) out.push({ id: 'OCIOSO_SIEMPRE', nombre: 'El mismo plan con el dinero ocioso siempre dentro', plan: { ...plan, piezas: plan.piezas.map(sinReglaOcioso) } })
    if (plan.piezas.some(x => x.tipo === 'estrategia')) out.push({ id: 'OCIOSO_LIQUIDEZ', nombre: 'El mismo plan con el dinero ocioso en liquidez', plan: { ...plan, piezas: plan.piezas.map(x => x.tipo === 'estrategia' ? sinReglaOcioso({ ...x, ocioso: 'LIQUIDEZ' }) : x) } })   // §196: sin bloques de estrategia no hay ocioso
    // §190: cada bloque solo, con TODO tu dinero y las mismas reglas del plan (comisiones, impuestos, ocioso, venta el último día): el plan
    // de un bloque de siempre (sin «Reparto entre bloques»). Si tu plan acaba por encima de todos, combinar te ha dado algo.
    plan.piezas.filter(esBloque).forEach((x, k) => out.push({ id: `BLOQUE_${x.id}`, bloque: k + 1, ...(x.donde === 'lista' ? { lista: x.id } : {}), nombre: `Solo la parte ${k + 1} con todo tu dinero`,
      plan: { ...plan, piezas: [{ ...x, peso: 1 }], reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } } } }))
    // §200: de cada bloque «Con pesos» con reglas, el MISMO plan con ese bloque sin sus reglas (sus pesos, su «volver a los pesos» y lo
    // demás, igual): ¿aportan algo sus reglas?
    plan.piezas.filter(esBloque).forEach((x, k) => { if (x.tipo === 'pesos' && (x.reglas?.length || x.escalones || x.normas?.length)) { const { reglas, escalones, ...sin0 } = x, sin = x.normas ? { ...sin0, normas: [] } : sin0   // §307: y sin sus escalones; §318: y sin las reglas únicas
      out.push({ id: `SINREGLAS_${x.id}`, bloque: k + 1, nombre: `La parte ${k + 1} sin sus reglas`, plan: { ...plan, piezas: plan.piezas.map(y => y === x ? sin : y) } }) } })
    return out
  }
  // §279: un plan de un solo bloque «Con pesos» (sin estrategia): el mismo plan sin sus reglas.
  if (!est) { (plan.piezas || []).forEach(x => { if (x.tipo === 'pesos' && (x.reglas?.length || x.escalones || x.normas?.length)) { const { reglas, escalones, ...sin0 } = x, sin = x.normas ? { ...sin0, normas: [] } : sin0   // §307: y sin sus escalones; §318
    out.push({ id: `SINREGLAS_${x.id}`, bloque: 1, nombre: 'Sin sus reglas', plan: { ...plan, piezas: plan.piezas.map(y => y === x ? sin : y) } }) } }) }
  // §329: una cartera con reglas: la misma cartera sin sus reglas (los mismos pesos de partida, sin tocarlos nunca).
  if (est && plan.reparto?.cuenta === 'cartera' && plan.piezas[0]?.normas?.length) out.push({ id: `SINREGLAS_${plan.piezas[0].id}`, bloque: 1, nombre: 'Sin sus reglas', plan: { ...plan, piezas: plan.piezas.map((y, k) => k === 0 ? { ...y, normas: [] } : y) } })
  // §94: con lista, también el mismo plan con el ocioso en liquidez (fase 9); comprar y mantener el valor, solo con una acción.
  if (est?.ociosoRegla) out.push({ id: 'OCIOSO_SIEMPRE', nombre: 'El mismo plan con el dinero ocioso siempre dentro', plan: { ...plan, piezas: plan.piezas.map(sinReglaOcioso) } })   // §204
  if (est && !mant) out.push({ id: 'OCIOSO_LIQUIDEZ', nombre: 'El mismo plan con el dinero ocioso en liquidez', plan: { ...plan, piezas: plan.piezas.map(x => x.tipo === 'estrategia' ? sinReglaOcioso({ ...x, ocioso: 'LIQUIDEZ' }) : x) } })
  // §95: con lista, en lugar de comprar y mantener el valor, comprar y mantener la lista a partes iguales (pieza «cesta»; mismo id ACTIVO,
  // así la pantalla y /api/plan la tratan igual: fila, línea y órdenes).
  // §112: con el Nasdaq-100 no: sus valores cambian cada año y comprar y mantener todos a partes iguales no es una alternativa con sentido
  // (en «La cartera por dentro» está el B&H del universo, que reparte cada 1 de enero entre los elegidos; aquí queda Buy&Hold QQQ).
  // §277: con una vista del screener, dos «comprar y mantener»: la vista siguiendo su lista (ACTIVO, como la lista a partes iguales) y
  // la lista del primer día sin tocarla (VISTA_PRIMER).
  // §328: con piezas sueltas, la lista de la primera estrategia está en datos.listas[su id] (datosDeReferencia la pone donde la busca la cesta).
  const deLista = esSueltas(plan) && est?.donde === 'lista' ? { lista: est.id } : {}   // §329: también la cartera con reglas
  if (est && est.donde === 'lista' && /^(vista:\d+|ndx_todo|sp500_todo)$/.test(est.lista?.universo || '')) {
    if (!mant) out.push({ id: 'ACTIVO', ...deLista, nombre: est.lista.universo === 'ndx_todo' ? 'Buy&Hold del Nasdaq-100 (lo sigue)' : est.lista.universo === 'sp500_todo' ? 'Buy&Hold del S&P 500 entero, a partes iguales (lo sigue)' : 'Buy&Hold de la vista (sigue la lista)', plan: base(plan, [{ id: 'ref', tipo: 'cesta', vista: 'sigue', peso: 1 }]) })
    out.push({ id: 'VISTA_PRIMER', ...deLista, nombre: 'Buy&Hold de la lista del primer día', plan: base(plan, [{ id: 'ref', tipo: 'cesta', vista: 'primerDia', peso: 1 }]) })
  }
  if (est && !mant && est.donde === 'lista' && (est.lista?.universo || 'manual') === 'manual') out.push({ id: 'ACTIVO', ...deLista, nombre: 'Lo mismo a la lista a partes iguales (comprar y mantener)', plan: base(plan, [{ id: 'ref', tipo: 'cesta', peso: 1 }]) })
  if (est && est.donde !== 'lista') {
    out.push({ id: 'ACTIVO', nombre: `Lo mismo a ${est.activo} (comprar y mantener)`, plan: base(plan, [{ id: 'ref', tipo: 'activo', activo: est.activo, peso: 1 }]) })
  }
  return out
}

// §190: los datos de una referencia: la de un bloque con lista, con los candidatos de ese bloque donde los busca el plan de un bloque.
export const datosDeReferencia = (x, datos) => x.lista && datos.listas?.[x.lista] ? { ...datos, lista: datos.listas[x.lista] } : datos
// Una ejecución con sus medidas (sin la serie diaria completa si resumen).
export function midePlan(plan, datos, { detalle = false, libro = false } = {}) {
  const r = ejecutaPlan(plan, datos, { detalle, libro })
  const m = medidasPlan({ serie: r.serie, flujos: r.flujos, valorNeto: r.valorNeto, impuestosPagados: r.impuestos?.pagados || 0, costesPagados: r.costes.pagados })
  return { medidas: m, ejecucion: r }
}

// El plan y sus referencias en el periodo del plan: medidas y la comparación por TWR neto.
// libro (docs/builder.md §155): con detalle, la ejecución del plan (no las referencias) trae también su libro.
export function evaluaPlan(plan0, datos, { detalle = true, libro = false } = {}) {
  const plan = planParaMotor(plan0) || plan0   // §326
  const p = midePlan(plan, datos, { detalle, libro: detalle && libro })
  const refs = referenciasDe(plan, { conEtf: !!plan.etf && !!datos.etf?.[p.ejecucion.i0] }).map(x => ({ id: x.id, nombre: x.nombre, ...midePlan(x.plan, datosDeReferencia(x, datos)) }))
  const comparaciones = refs.map(x => ({ id: x.id, nombre: x.nombre, difTwrNeto: p.medidas.twrNeto - x.medidas.twrNeto, mejoraTwr: p.medidas.twrNeto > x.medidas.twrNeto,
    difTir: p.medidas.tir != null && x.medidas.tir != null ? p.medidas.tir - x.medidas.tir : null, difValorNeto: p.medidas.valorNeto - x.medidas.valorNeto }))
  const es = detalle ? p.ejecucion.estrategias : null, fechas = es ? p.ejecucion.serie.map(x => x.date) : null
  return { plan: { medidas: p.medidas, ejecucion: detalle ? p.ejecucion : resumenEjecucion(p.ejecucion) }, referencias: refs.map(x => ({ id: x.id, nombre: x.nombre, medidas: x.medidas })), comparaciones,
    ...(es ? { descorrelacion: Object.fromEntries(Object.entries(es).filter(([, x]) => !x.lista).map(([id, x]) => [id, descorrelacion({ fechas, curva: x.curva, ocioso: x.cierresOcioso })])) } : {}) }
}
const resumenEjecucion = (r) => ({ valorNeto: r.valorNeto, aportado: r.aportado, patrimonio: r.patrimonio, costes: r.costes, impuestos: r.impuestos ? { pagados: r.impuestos.pagados, final: r.impuestos.final, porAnio: r.impuestos.porAnio } : null, rebalanceosPiezas: r.rebalanceosPiezas })

// Inicios rodantes (decisión 8): el plan desde el 1 de enero de cada año, con `duracion` años (o hasta el final de los datos
// si se pide `hastaElFinal`), dentro del rango [desde, hasta]. Para cada inicio, el TWR neto y la TIR del plan y de cada
// referencia; y el resumen: mediana, peor y mejor, y en cuántos inicios el plan gana a cada referencia por TWR neto.
export function iniciosRodantes(plan, datos, { desde, hasta, duracion = 10, hastaElFinal = false } = {}) {
  const f0 = desde || datos.fechas[0], f1 = hasta || datos.fechas[datos.fechas.length - 1]
  const filas = []
  for (let y = Number(f0.slice(0, 4)); ; y++) {
    const d = `${y}-01-01`, h = hastaElFinal ? f1 : `${y + duracion - 1}-12-31`
    if (d < f0) continue
    if (h > f1 || d >= f1) break
    const p = { ...plan, periodo: { desde: d, hasta: h } }
    try {
      const e = evaluaPlan(p, datos, { detalle: false })
      filas.push({ desde: d, hasta: h, plan: corto(e.plan.medidas), referencias: Object.fromEntries(e.referencias.map(x => [x.id, corto(x.medidas)])) })
    } catch (_) { /* sin datos para ese inicio (p. ej., el ETF aún no existía): se salta */ }
  }
  const resumen = (vals) => { const v = vals.filter(Number.isFinite).sort((a, b) => a - b); return v.length ? { n: v.length, mediana: v[Math.floor((v.length - 1) / 2)] / 2 + v[Math.ceil((v.length - 1) / 2)] / 2, peor: v[0], mejor: v[v.length - 1] } : null }
  const ids = filas.length ? Object.keys(filas[0].referencias) : []
  return { duracion: hastaElFinal ? null : duracion, filas,
    resumen: { plan: { twrNeto: resumen(filas.map(f => f.plan.twrNeto)), tir: resumen(filas.map(f => f.plan.tir)) },
      referencias: Object.fromEntries(ids.map(id => [id, { twrNeto: resumen(filas.map(f => f.referencias[id]?.twrNeto)), gana: filas.filter(f => f.plan.twrNeto > f.referencias[id]?.twrNeto).length }])) } }
}
const corto = (m) => ({ twrNeto: m.twrNeto, twr: m.twr, tir: m.tir, caida: m.caida.caida, valorNeto: m.valorNeto, aportado: m.aportado, diasDebajoAportado: m.frenteAportado.diasDebajo })
export { usaEtf }

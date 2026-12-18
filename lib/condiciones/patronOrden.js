// lib/condiciones/patronOrden.js — §402: la ENTRADA y el STOP de un patrón, para la orden «En la entrada del patrón» y el stop
// «En el stop del patrón» de las estrategias (lib/editor/interprete.js). Puro. Usa el MISMO detalle que las condiciones del catálogo,
// «Oportunidades» del screener y el gráfico (lib/condiciones/baseAjustada.js, setups.js, bandera.js, retroceso.js y triangulo.js): los días en que
// compra la orden son exactamente los de «Han roto hoy».
//
//   · Base ajustada, taza con asa y bandera alcista: el día en que el máximo SUPERA el techo / el asa / la línea de una formación lista
//     al cierre de la víspera (la primera vez en 10 velas, con su riesgo y su volumen); entrada = ese nivel, o la apertura si abre ya
//     por encima; stop = el suelo de la caja / del asa / el mínimo de la bandera.
//   · Rompe el retroceso: el día en que salta la orden puesta en el máximo de la vela de la señal; stop = el mínimo de esa vela.
//   · Triángulo o cuña alcista (§404): el día en que salta la orden puesta en el máximo de la vela que cerró sobre la línea de arriba (y
//     que baja con cada vela de máximo más bajo); stop = el último mínimo apoyado en la línea de abajo.
//   · Cambio de estructura alcista (§406): igual, en el máximo de la vela que cerró sobre el último máximo más bajo; stop = el mínimo más alto.
//   · Base plana larga (§407): igual, en el máximo de la vela que cerró sobre el techo; stop = el mínimo de las 10 últimas velas de la base.
//   · VCP (§409): igual, en el máximo de la vela que cerró sobre el pivote con volumen; stop = el mínimo de la última contracción.
//   · Pivote episódico: se sabe al CIERRE del día del hueco; entrada = ese cierre; stop = el mínimo de ese día (alCierre: true).
//
// Ejemplo (base): caja con techo 108 € y suelo 100 €, lista al cierre del lunes; el martes abre a 107,50 € y llega a 110 € →
// compra a 108 €, stop en 100 €, riesgo 8 ÷ 108 = 7,4 %. Si el martes abriese a 109 €, compraría a 109 € (riesgo 9 ÷ 109 = 8,3 %:
// con el máximo de riesgo de la condición en 8 %, ese día no cuenta y no compra).
import { detalleBase } from './baseAjustada'
import { detalleTaza, detallePivote } from './setups'
import { detalleBandera } from './bandera'
import { detalleRetroceso } from './retroceso'
import { detalleTriangulo } from './triangulo'
import { detalleEstructura } from './estructura'
import { detalleBasePlana } from './baseplana'
import { detalleVcp } from './vcp'

export const PATRONES_ORDEN = Object.freeze({ baseAjustada: 'base ajustada', tazaConAsa: 'taza con asa', banderaAlcista: 'bandera alcista',
  rompeRetroceso: 'rompe el retroceso', trianguloAlcista: 'triángulo o cuña alcista', cambioEstructura: 'cambio de estructura alcista', basePlanaLarga: 'base plana larga', vcp: 'VCP', pivoteEpisodico: 'pivote episódico' })

// La primera fila de patrón de una condición (o de una lista): { c, p } o null. No entra en los parámetros (p).
export function filaPatron(x) {
  if (Array.isArray(x)) { for (const y of x) { const r = filaPatron(y); if (r) return r } return null }
  if (!x || typeof x !== 'object') return null
  if (PATRONES_ORDEN[x.c]) return { c: x.c, p: x.p || {} }
  for (const [k, y] of Object.entries(x)) if (k !== 'p') { const r = filaPatron(y); if (r) return r }
  return null
}

// La misma condición con su PRIMERA fila de patrón cambiada por «siempre» ({ c: 'cierto' }): con la orden en la entrada del patrón,
// el patrón decide el día de la compra y las demás filas (los filtros) se miran al cierre de la víspera.
export function quitaPatron(x, c) {
  let hecho = false
  const va = (y) => {
    if (hecho || !y || typeof y !== 'object') return y
    if (Array.isArray(y)) return y.map(va)
    if (y.c === c) { hecho = true; return { c: 'cierto' } }
    const out = {}
    for (const [k, z] of Object.entries(y)) out[k] = k === 'p' ? z : va(z)
    return out
  }
  return va(x)
}

const stopDe = (x) => x ? (x.stop ?? x.suelo ?? null) : null   // el retroceso lleva los dos: su stop es el de la vela de la señal
// { alCierre, rompe[i]: { entrada, stop } | null (el día en que compra la orden), marca[t]: el stop del patrón que se ve al cierre de
// t (el de la ruptura de ese día o, si no, el de la formación lista; null si no hay) }.
export function nivelesPatron(velas, c, p = {}) {
  if (c === 'pivoteEpisodico') {
    const d = detallePivote(velas, p)
    return { alCierre: true, rompe: d.salta.map(x => x ? { entrada: x.entrada, stop: x.stop } : null), marca: d.salta.map(stopDe) }
  }
  const d = c === 'baseAjustada' ? detalleBase(velas, p) : c === 'tazaConAsa' ? detalleTaza(velas, p) : c === 'banderaAlcista' ? detalleBandera(velas, p)
    : c === 'rompeRetroceso' ? detalleRetroceso(velas, p) : c === 'trianguloAlcista' ? detalleTriangulo(velas, p) : c === 'cambioEstructura' ? detalleEstructura(velas, p) : c === 'basePlanaLarga' ? detalleBasePlana(velas, p) : c === 'vcp' ? detalleVcp(velas, p) : null
  if (!d) return null
  return { alCierre: false, rompe: d.rompe.map(x => x ? { entrada: x.entrada, stop: stopDe(x) } : null), marca: velas.map((_, t) => stopDe(d.rompe[t]) ?? stopDe(d.formada[t])) }
}

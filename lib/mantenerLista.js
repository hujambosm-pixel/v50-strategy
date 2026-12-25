// lib/mantenerLista.js — COMPRAR Y MANTENER una lista entera (docs/builder.md §437): lo que da elegir esas empresas, sin ninguna estrategia. Puro.
//   · El primer día, a la apertura, todos los valores de la lista a partes iguales.
//   · Si la lista cambia (una vista cada lunes, el Nasdaq-100 cuando cambia): a la apertura vende lo que sale y ese dinero va, a partes iguales,
//     SOLO a lo que entra. Lo que sigue no se toca; si no entra nada, el dinero espera (la misma regla que el Buy&Hold de una vista en los planes, §277).
//   · Sin máscara (tu lista de hoy): un valor que aún no cotiza tiene su parte guardada y se compra el día que empieza (como «B&H Diversif.» de «Comparar»).
//   · Un valor que deja de cotizar se vende a su último cierre. Salvo el primer día, nada de compras cuya comisión pase del 1 %. Todo se vende el último día.
import { admiteEntrada } from './universoDinamico'
import { netoDeOperacion, normalizaComisiones } from './comisiones'

const MAX_COSTE = 0.01
// activos: [{ symbol, data: velas del periodo }] · fechas: el eje de días · mascara: { símbolo: [[desde, hasta)] } o null.
// Devuelve { curva: [{ date, value }], ops (compras), invertido (% de media), pesos: [[símbolo, % del final], …] de más a menos }.
export function mantieneLista({ activos, fechas, mascara = null, capitalIni, comisiones = null }) {
  const com = normalizaComisiones(comisiones), A = activos.filter(a => a.data?.length).map(a => ({ s: a.symbol, v: a.data, ix: new Map(a.data.map((b, i) => [b.date, i])), fin: a.data[a.data.length - 1].date, acc: 0, px: null, dentro: false, parte: 0 }))
  let caja = capitalIni, ops = 0, suma = 0, pesos = []
  // Lo que se cobra al vender `acc` acciones a `px` y las que se compran con `x` euros: con la fórmula de comisiones de siempre.
  const compra = (a, x, px, primera) => { const neto = netoDeOperacion(x, 0, com).capitalInvertido
    if (!(px > 0) || !(neto > 0) || (!primera && (x - neto) / x > MAX_COSTE)) return
    a.acc = neto / px; caja -= x; ops++ }
  const vende = (a, px) => { const x = a.acc * px, pct = com.porcentaje ? x * com.porcentaje / 100 : 0; caja += Math.max(0, x - com.venta - (com.minimo ? Math.max(pct, com.minimo) : pct)); a.acc = 0 }
  if (!mascara) for (const a of A) a.parte = capitalIni / A.length
  const curva = fechas.map((date, k) => {
    const nuevos = []
    for (const a of A) {
      const i = a.ix.get(date), b = i == null ? null : a.v[i], esta = !mascara || admiteEntrada(mascara, a.s, date)
      if (a.acc > 0 && date > a.fin) vende(a, a.px)
      else if (a.acc > 0 && !esta && b) vende(a, b.open > 0 ? b.open : b.close)
      if (mascara) { if (b) { if (esta && !a.dentro && !(a.acc > 0)) nuevos.push([a, b]); a.dentro = esta } else if (!esta) a.dentro = false }
      else if (b && a.parte > 0) { compra(a, a.parte, b.open > 0 ? b.open : b.close, true); a.parte = 0 }
    }
    if (nuevos.length && caja > 0) { const x = caja / nuevos.length, primera = !ops; for (const [a, b] of nuevos) compra(a, x, b.open > 0 ? b.open : b.close, primera) }
    let vale = 0
    for (const a of A) { const i = a.ix.get(date); if (i != null) a.px = a.v[i].close; if (a.acc > 0) vale += a.acc * a.px }
    suma += vale / ((vale + caja) || 1)
    if (k === fechas.length - 1) pesos = A.filter(a => a.acc > 0).map(a => [a.s, a.acc * a.px / (vale + caja) * 100]).sort((x, y) => y[1] - x[1])
    if (k === fechas.length - 1) for (const a of A) if (a.acc > 0) vende(a, a.px)
    return { date, value: k === fechas.length - 1 ? caja : vale + caja }
  })
  return { curva, ops, pesos, invertido: fechas.length ? suma / fechas.length * 100 : 0 }
}

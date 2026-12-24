// lib/esperaCompra.js — la ESPERA hasta la primera compra (docs/builder.md §432). Puro. Comprar y mantener trabaja desde el primer día; una
// estrategia espera a su señal. Aquí se dice cuánto esperó y qué hizo mientras aquello con lo que se compara, para no leer mal la diferencia.
export const MIN_DIAS_ESPERA = 7
const dma = (d) => d.split('-').reverse().join('/')
const num = (x) => Math.abs(x).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// inicio, compra: fechas AAAA-MM-DD. cambio: lo que hizo mientras lo comparado, en tanto por uno (o null). null si no hubo espera que contar.
export function esperaCompra({ inicio, compra, cambio = null }) {
  if (!inicio || !compra) return null
  const dias = Math.round((Date.parse(compra) - Date.parse(inicio)) / 864e5)
  return dias < MIN_DIAS_ESPERA ? null : { dias, compra, cambio: Number.isFinite(cambio) ? cambio : null }
}
export function textoEspera(e, conQue) {
  if (!e) return null
  const mientras = e.cambio == null ? '' : Math.abs(e.cambio) < 0.0005 ? ` En esa espera, ${conQue} se quedó igual.`
    : ` En esa espera, ${conQue} ${e.cambio > 0 ? 'subió' : 'bajó'} un ${num(e.cambio * 100)} %: ${e.cambio > 0 ? 'esa subida se la perdió la estrategia' : 'esa caída se la ahorró la estrategia'}.`
  return `Primera compra el ${dma(e.compra)}, ${e.dias} días después de empezar.${mientras}`
}

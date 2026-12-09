// lib/movidoPorTi.js — §361: los gráficos enlazados en el tiempo (syncRef) que van DEBAJO del de velas (equity, ocupación, TradeLog…)
// solo arrastran a los demás cuando eres TÚ quien los mueve (rueda, arrastrar, teclado). Al dibujarse, la librería les pone todo el
// periodo (fitContent); antes eso se enviaba a los demás y el gráfico de velas de la Watchlist perdía los meses de
// Configuración › Gráfico (recentMonths) y salía con todo el periodo. El gráfico de velas manda: su encuadre sí se envía siempre.
// movidoPorTi(chart): true si has tocado ese gráfico en los últimos 800 ms o mantienes el botón pulsado sobre él.
const MS = 800
export function movidoPorTi(chart) {
  let el = null
  try { el = chart.chartElement() } catch (_) { return true }
  if (!el || typeof el.addEventListener !== 'function') return true
  if (!el.__movidoPorTi) {
    const st = { hasta: 0, pulsado: false }
    const marca = () => { st.hasta = Date.now() + MS }
    for (const ev of ['wheel', 'touchstart', 'touchmove', 'keydown']) el.addEventListener(ev, marca, { passive: true, capture: true })
    el.addEventListener('pointerdown', () => { st.pulsado = true; marca() }, { capture: true })
    el.addEventListener('pointermove', (e) => { if (e.buttons) marca() }, { passive: true, capture: true })
    const suelta = () => { if (st.pulsado) { st.pulsado = false; marca() } }
    if (typeof window !== 'undefined') window.addEventListener('pointerup', suelta, { capture: true })
    el.__movidoPorTi = st
    return false
  }
  const st = el.__movidoPorTi
  return st.pulsado || Date.now() < st.hasta
}

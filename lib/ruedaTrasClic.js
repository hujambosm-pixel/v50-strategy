// lib/ruedaTrasClic.js — §362 (pedido por Sergi el 09/12): en los gráficos, la rueda del ratón NO acerca ni mueve el gráfico hasta hacer
// clic en él; al salir del gráfico se vuelve a apagar. Así se puede bajar por la página con la rueda en cualquier punto. Es lo mismo que
// ya hacían los minigráficos del Replay (§256) y las velas de «Detalle» del plan (§167), ahora en todos los gráficos de lightweight-charts.
// ruedaTrasClic(chart): lo pone en marcha en ese gráfico (se puede llamar al crearlo; arrastrar con el ratón sigue funcionando siempre).
const opc = (si) => ({ handleScroll: { mouseWheel: si, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true }, handleScale: { mouseWheel: si, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true } })
export function ruedaTrasClic(chart) {
  let el = null
  try { el = chart.chartElement() } catch (_) { return }
  if (!el || typeof el.addEventListener !== 'function') return
  const pon = (si) => { try { chart.applyOptions(opc(si)) } catch (_) {} }
  pon(false)
  el.addEventListener('mousedown', () => pon(true), { capture: true })
  el.addEventListener('mouseleave', () => pon(false))
}

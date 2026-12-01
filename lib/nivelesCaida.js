// lib/nivelesCaida.js — «Niveles de caída desde el máximo» (docs/builder.md §304). PURO. Pedido por Sergi el 01/12: ver en el gráfico los
// escalones −10 %, −20 %… desde el máximo, con su % y su precio, y que sea un indicador de TODA la app (no solo del Replay).
// Lo usan: el indicador del gráfico (ventana «📈 Indicadores», CandleChart) y el gráfico del Replay con una «Condición con pasos»
// (lib/replay/senales.js graficoSenal), con LA MISMA cuenta que la condición (lib/condiciones/conPasos.js): el máximo es el MÁXIMO DE
// LA VELA (o el cierre, si se pide) y el nivel k es máximo × (1 − k × paso %). Con 120 y 10 %: 108, 96, 84.
//   opciones: { paso (%), niveles (cuántos), velas: null = desde la primera vela | n = las últimas n velas, conMaximoVela (por defecto sí) }
// Devuelve [{ k, pct, valores }] con un valor por vela (null mientras no hay máximo). Nada mira al futuro: en la vela i, el máximo de hasta i.
export const NIVELES_MAX = 10

export function nivelesCaida(bars, { paso = 10, niveles = 3, velas = null, conMaximoVela = true } = {}) {
  const b = Array.isArray(bars) ? bars : []
  const p = Number(paso), n = Math.min(NIVELES_MAX, Math.max(1, Math.floor(Number(niveles) || 1)))
  if (!b.length || !(p > 0 && p < 100)) return []
  const maximos = maximosVela(b, velas, conMaximoVela)
  const out = []
  for (let k = 1; k <= n; k++) {
    const f = 1 - k * p / 100
    if (f <= 0) break
    out.push({ k, pct: k * p, valores: maximos.map(m => (m == null ? null : m * f)) })
  }
  return out
}

// El máximo hasta cada vela (de todas, o de las últimas `velas`), con el máximo de la vela o el cierre. Lo usan también los escalones de
// una parte Buy&Hold del plan (lib/planes/pesos.js, §306).
export function maximosVela(bars, velas = null, conMaximoVela = true) {
  const b = Array.isArray(bars) ? bars : []
  const alto = (x) => { const v = conMaximoVela ? (x?.high ?? x?.close) : x?.close; return Number.isFinite(v) ? v : null }
  const ventana = Number.isInteger(velas) && velas >= 2 ? velas : null
  const maximos = new Array(b.length).fill(null)
  if (!ventana) {
    let m = null
    for (let i = 0; i < b.length; i++) { const v = alto(b[i]); if (v != null && (m == null || v > m)) m = v; maximos[i] = m }
  } else {
    const cola = []   // índices con altos decrecientes (máximo de una ventana deslizante)
    for (let i = 0; i < b.length; i++) {
      const v = alto(b[i])
      if (v != null) { while (cola.length && alto(b[cola[cola.length - 1]]) <= v) cola.pop(); cola.push(i) }
      while (cola.length && cola[0] <= i - ventana) cola.shift()
      maximos[i] = cola.length ? alto(b[cola[0]]) : null
    }
  }
  return maximos
}

// «−10 %», «−12,5 %».
export const rotuloNivel = (pct) => `−${String(Math.round(pct * 100) / 100).replace('.', ',')} %`

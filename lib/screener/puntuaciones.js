// lib/screener/puntuaciones.js — §353: las PUNTUACIONES de la ficha de «Oportunidades» (asesor de entradas, paso 4, parte 3; boceto
// bocetos/asesor-setups.html: «Puntuaciones propias y transparentes, cada pastilla con su «?» y la cuenta»). Lógica PURA. De 0 a 100;
// sin el dato, null («—»). Cada una es una RECTA entre dos cifras (por debajo, 0; por encima, 100) y, si junta varias, la MEDIA de
// las que tienen dato. No son un veredicto: ordenan y resumen cifras que ya están en el screener.
//
//   CALIDAD (al menos 2 de 4): ROCE 0 % → 0, 30 % → 100 · ROE 0 % → 0, 25 % → 100 · cobertura de intereses ×1 → 0, ×10 → 100 (no paga
//     intereses = 100) · deuda: deuda neta ≤ 0 → 100; si no, deuda ÷ patrimonio 0 → 100, 2 → 0.
//   CRECIMIENTO (al menos 1 de 2): ventas en 5 años 0 % → 0, +100 % (el doble) → 100 · crecimiento esperado 0 % → 0, 25 % al año → 100.
//   MOMENTO: la fuerza relativa en percentil, tal cual (0–100).
//   RUPTURA: distancia al máximo de 52 semanas 25 % → 0, 0 % → 100. (§354: antes juntaba el volumen del último día; ahora el volumen
//     tiene su propia pastilla.)
//   VOLUMEN (§354; al menos 1 de 3; lo de cada fila, lib/screener/oportunidades.js volumenDe): el día de la ruptura ×1 → 0, ×2 → 100 ·
//     sequía en la caja ×1,2 → 0, ×0,6 → 100 · días que suben ÷ días que bajan (U/D) ×0,8 → 0, ×1,5 → 100.
//   RIESGO: (entrada − stop) ÷ entrada; 2 % o menos → 100, 10 % → 28 (100 − 9 por cada punto por encima de 2 %), 13,1 % o más → 0.
//   POSICIÓN (¿es buena empresa y va fuerte?) = media de Calidad, Crecimiento y Momento. ENTRADA (¿es buen momento para entrar?) =
//     media de Ruptura, Volumen, Riesgo y Momento.
// Ejemplo: ROCE 24 % (80), ROE 30 % (100), sin intereses (100), deuda neta negativa (100) → Calidad (80 + 100 + 100 + 100) ÷ 4 = 95.
// Riesgo 7,4 % → 100 − 9 × 5,4 = 51,4 → 51.

const fin = (x) => typeof x === 'number' && Number.isFinite(x)
const recta = (x, x0, x1) => !fin(x) ? null : Math.max(0, Math.min(100, (x - x0) / (x1 - x0) * 100))
const media = (xs, minimo = 1) => { const v = xs.filter(fin); return v.length >= minimo ? v.reduce((a, b) => a + b, 0) / v.length : null }
const r0 = (x) => x == null ? null : Math.round(x)
const n1 = (x) => fin(x) ? x.toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—'

export function puntuaciones(e, riesgo, vol = null) {
  const m = e?.m || {}, t = e?.t || {}
  const deuda = fin(m.deudaNeta) && m.deudaNeta <= 0 ? 100 : recta(m.de, 2, 0)
  const cobInt = m.sinIntereses ? 100 : recta(m.cobInt, 1, 10)
  const cal = { roce: recta(m.roce, 0, 30), roe: recta(m.roe, 0, 25), cobInt, deuda }
  const cre = { ventas5: recta(m.ventas5, 0, 100), esperado: recta(m.crecEsperado, 0, 25) }
  const rup = { cerca: fin(t.dist52) ? recta(25 - t.dist52, 0, 25) : null }
  const vo = { ruptura: recta(vol?.ruptura, 1, 2), sequia: fin(vol?.sequia) ? recta(1.2 - vol.sequia, 0, 0.6) : null, ud: recta(vol?.ud, 0.8, 1.5) }
  const volumen = media(Object.values(vo))
  const calidad = media(Object.values(cal), 2), crecimiento = media(Object.values(cre)), momento = fin(t.frPct) ? t.frPct : null
  const ruptura = media(Object.values(rup)), riesgoP = fin(riesgo) ? Math.max(0, Math.min(100, 100 - 9 * (riesgo * 100 - 2))) : null
  return {
    calidad: r0(calidad), crecimiento: r0(crecimiento), momento: r0(momento), ruptura: r0(ruptura), volumen: r0(volumen), riesgo: r0(riesgoP),
    posicion: r0(media([calidad, crecimiento, momento])), entrada: r0(media([ruptura, volumen, riesgoP, momento])),
    cuentas: {
      calidad: `ROCE ${n1(m.roce)} % → ${n1(r0(cal.roce))} · ROE ${n1(m.roe)} % → ${n1(r0(cal.roe))} · cobertura de intereses ${m.sinIntereses ? 'no paga' : '×' + n1(m.cobInt)} → ${n1(r0(cal.cobInt))} · deuda ${fin(m.deudaNeta) && m.deudaNeta <= 0 ? 'neta negativa' : 'deuda ÷ patrimonio ' + n1(m.de)} → ${n1(r0(cal.deuda))}`,
      crecimiento: `ventas en 5 años ${fin(m.ventas5) ? (m.ventas5 >= 0 ? '+' : '') + n1(m.ventas5) + ' %' : '—'} → ${n1(r0(cre.ventas5))} · crecimiento esperado ${fin(m.crecEsperado) ? n1(m.crecEsperado) + ' %' : '—'} → ${n1(r0(cre.esperado))}`,
      momento: `fuerza relativa en percentil: ${n1(momento)}`,
      ruptura: `a ${n1(t.dist52)} % del máximo de 52 semanas → ${n1(r0(rup.cerca))}`,
      volumen: [vol?.ruptura != null ? `el día de la ruptura ×${n1(vol.ruptura)} → ${n1(r0(vo.ruptura))}` : null, vol?.sequia != null ? `en la caja ×${n1(vol.sequia)} de lo normal → ${n1(r0(vo.sequia))}` : null,
        vol?.ud != null ? `días que suben ÷ días que bajan ×${n1(vol.ud)} → ${n1(r0(vo.ud))}` : null].filter(Boolean).join(' · ') || '—',
      riesgo: fin(riesgo) ? `riesgo ${n1(riesgo * 100)} % → 100 − 9 × (${n1(riesgo * 100)} − 2) = ${n1(r0(riesgoP))}` : '—',
    },
  }
}

// El color de una pastilla: 70 o más, bien; de 40 a 69, regular; menos, mal; sin dato, gris.
export const nivelPuntuacion = (x) => x == null ? 'nada' : x >= 70 ? 'bien' : x >= 40 ? 'regular' : 'mal'

export const AYUDA_PUNTUACIONES = ['Las puntuaciones', 'Resumen de 0 a 100 de cifras que ya están en el screener (no son un veredicto). POSICIÓN = ¿buena empresa que va fuerte?: media de Calidad (ROCE, ROE, cobertura de intereses, deuda), Crecimiento (ventas en 5 años, crecimiento esperado) y Momento (fuerza relativa en percentil). ENTRADA = ¿buen momento para entrar?: media de Ruptura (cerca de máximos), Volumen (el del día de la ruptura frente a lo normal, si se ha secado dentro de la caja y si los días que suben negocian más que los que bajan), Riesgo (distancia al stop: 2 % = 100, 10 % = 28) y Momento. Cada cifra va en una recta entre dos números (p. ej. ROCE 0 % = 0 y 30 % = 100). Pasa el ratón por una pastilla para ver su cuenta. En verde 70 o más; en amarillo de 40 a 69; en rojo, menos.', 'Riesgo 7,4 %: 100 − 9 × (7,4 − 2) = 51. ROCE 24 %: 24 ÷ 30 × 100 = 80.']

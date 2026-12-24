// lib/recuadroValor.js — cuentas del RECUADRO que sale al pasar el ratón por un valor de la Watchlist (docs/builder.md §434). Puro: ni red ni base.
import { calcEMA } from './backtester'

export const CONSENSO = { strong_buy: ['Compra fuerte', 'sube'], buy: ['Compra', 'sube'], hold: ['Mantener', 'neutro'], underperform: ['Infraponderar', 'baja'], sell: ['Venta', 'baja'], strong_sell: ['Venta fuerte', 'baja'] }
const num = (x) => typeof x === 'number' && Number.isFinite(x)

// El último año (253 cierres = 252 variaciones) con la EMA 200 calculada sobre TODAS las velas que lleguen.
export function precioDe(velas) {
  const vs = (velas || []).filter(v => num(v?.close) && v.close > 0)
  if (vs.length < 2) return null
  const ema = vs.length >= 200 ? calcEMA(vs.map(v => v.close), 200) : [], i0 = Math.max(0, vs.length - 253)
  const puntos = vs.slice(i0).map((v, i) => ({ f: v.date, c: v.close, m: num(ema[i0 + i]) && i0 + i >= 199 ? ema[i0 + i] : null }))
  const u = puntos[puntos.length - 1]
  return { puntos, ultimo: u.c, fecha: u.f, variacion: (u.c / puntos[0].c - 1) * 100, entero: i0 > 0 }
}

// El ejercicio que cierra el 1 de enero de 2022 es el de 2021 (años de 52–53 semanas: AVY, JNJ…).
const anio = (fin) => new Date(Date.parse(fin + 'T00:00:00Z') - 8 * 86400000).getUTCFullYear()

// filas de screener_cuentas de UNA empresa y un concepto → los 5 últimos ejercicios y, si son más nuevos, los últimos 12 meses.
export function cuentasDe(filas, concepto) {
  const mias = (filas || []).filter(f => f.concepto === concepto && f.valor != null && num(Number(f.valor))).sort((a, b) => a.fin < b.fin ? -1 : 1)
  const fy = mias.filter(f => f.periodo === 'FY'), ult = fy[fy.length - 1]
  if (fy.length < 2) return null
  const barras = [...new Map(fy.map(f => [anio(f.fin), Number(f.valor)]))].slice(-5).map(([a, v]) => ({ t: String(a), v }))
  const vistas = fy.slice(-5)
  // De un año a otro cambia el apartado del informe del que sale la cifra y además se hunde a menos de la mitad: seguramente falta una parte.
  const dudosa = vistas.some((f, i) => i > 0 && f.etiqueta !== vistas[i - 1].etiqueta && Number(vistas[i - 1].valor) > 0 && Number(f.valor) < Number(vistas[i - 1].valor) / 2)
  const ttm = mias.filter(f => f.periodo === 'TTM' && f.unidad === ult.unidad).pop()
  if (ttm && ttm.fin > ult.fin) barras.push({ t: '12 m', v: Number(ttm.valor), doce: true })
  return { barras, unidad: ult.unidad, dudosa }
}

// Cuánto crece al año entre el primero y el último ejercicio que se ven (sin los 12 meses, que no son un año entero más).
export function ritmoDe(c) {
  const b = (c?.barras || []).filter(x => !x.doce)
  if (b.length < 3 || c.dudosa) return null
  const a = b[0].v, z = b[b.length - 1].v, n = Number(b[b.length - 1].t) - Number(b[0].t)
  if (z <= 0) return { texto: 'con pérdidas', sube: false }
  if (a <= 0) return { texto: 'ya gana dinero', sube: true }
  const g = ((z / a) ** (1 / n) - 1) * 100
  return { pct: g, sube: g >= 0 }
}

// Lo que dicen los analistas (de /api/fundamentales). null si no hay precio objetivo: ETF, índices, oro…
export function analistasDe(ficha) {
  const a = ficha?.analistas, p = ficha?.mercado?.precio
  if (!num(a?.objetivoMedio) || !num(p) || p <= 0) return null
  const pot = (x) => num(x) ? (x / p - 1) * 100 : null
  return { consenso: CONSENSO[a.consenso]?.[0] || null, tono: CONSENSO[a.consenso]?.[1] || 'neutro', objetivo: a.objetivoMedio, potencial: pot(a.objetivoMedio), min: a.objetivoMin ?? null, max: a.objetivoMax ?? null, n: a.numAnalistas ?? null, moneda: ficha.moneda || null }
}

// lib/screener/tecnico.js — las cifras del piso TÉCNICO del screener (parte 2, fase 2a; docs/screener.md). Lógica PURA.
//
// tecnicoDe(velas) recibe velas DIARIAS CERRADAS ({ date, open, high, low, close, volume }, ordenadas; la vela en curso ya
// quitada) y devuelve lo que se guarda en public.screener_empresas.tecnico (sql/screener_tecnico.sql):
//   { fecha, cierre, ema200, ema50, ema20, max52, volUlt, volMedio50, cierre3m, velas }
//   · fecha / cierre: la última vela cerrada.
//   · ema200: la EMA de 200 del cierre con la MISMA función que el Builder (media() de lib/condiciones/indicadores.js, que usa
//     calcEMA: arranca con la media simple de las 200 primeras). Depende de dónde empiecen las velas: con 5 años (~1.260 velas)
//     el peso del arranque es (1 − 2/201)^1.060 ≈ 0,003 %: despreciable. Con menos de 200 velas, null.
//   · ema50 / ema20 (docs/screener.md §16): lo mismo con 50 y 20 velas. Con menos velas, null.
//   · max52: el máximo (high) de las últimas 252 velas, contando la última (52 semanas ≈ 252 sesiones). null con menos de 252.
//   · volUlt / volMedio50: el volumen de la última vela y la media de las 50 ANTERIORES (sin contarla). null si falta alguno.
//   · cierre3m: el cierre de 63 velas antes (3 meses ≈ 63 sesiones). null con menos de 64 velas.
//   · cierre6m / cierre9m / cierre12m (docs/screener.md §31): los de 126, 189 y 252 velas antes (para la fuerza relativa). null sin ellas.
//   · velas: cuántas velas se usaron.
// Las cifras de los filtros salen de ahí (cifrasTecnicas): así lo guardado son precios, y una fórmula se puede cambiar sin
// volver a descargar.
import { media } from '../condiciones/indicadores'
import { PESOS, TRIMESTRE, percentilEn } from '../fuerzaRelativa'

export const ANIOS_TECNICO = 5
export const VELAS_52S = 252
export const VELAS_3M = 63
export const VELAS_VOLUMEN = 50

// El ETF SPDR de cada sector (los 11 sectores GICS de lib/screener/sectores.js). 'Otros' no tiene.
export const ETF_SECTOR = {
  'Tecnología': 'XLK', 'Salud': 'XLV', 'Financieras': 'XLF', 'Consumo discrecional': 'XLY', 'Comunicación': 'XLC',
  'Industria': 'XLI', 'Consumo básico': 'XLP', 'Energía': 'XLE', 'Utilities': 'XLU', 'Inmobiliario': 'XLRE', 'Materiales': 'XLB',
}
export const MERCADO = 'SPY'
// Lo que no está en el screener pero hace falta: el mercado (SPY) y los ETF de sectores.
export const REFERENCIAS_TECNICO = [MERCADO, ...Object.values(ETF_SECTOR)]

const finito = (x) => typeof x === 'number' && Number.isFinite(x)
const r = (x) => finito(x) ? x : null

// §40 (opcional): { fechaRef } = el día del último máximo del mercado (picoMercado del SPY) → añade refFecha y cierreRef (el cierre del
// valor ESE día; sin vela ese día, no se añaden). { pico: true } → añade pico = picoMercado(velas) (solo para el SPY; no se guarda).
// Sin opciones, lo de siempre (las mismas claves).
export function tecnicoDe(velas, { fechaRef = null, pico = false } = {}) {
  const base = tecnicoBase(velas)
  if (!base) return null
  if (fechaRef) {
    const x = (velas || []).find(v => v && v.date === fechaRef && finito(v.close) && v.close > 0)
    if (x) { base.refFecha = fechaRef; base.cierreRef = x.close }
  }
  if (pico) base.pico = picoMercado(velas)
  return base
}
// §40: el último máximo del mercado = el día del CIERRE más alto de las últimas 252 velas (52 semanas), contando la última; con
// empate, el más reciente. { fecha, cierre } o null (sin velas). Con menos de 252 velas, entre las que haya.
export function picoMercado(velas) {
  const v = (velas || []).filter(x => x && x.date && finito(x.close) && x.close > 0)
  if (!v.length) return null
  let m = null
  for (let i = Math.max(0, v.length - VELAS_52S); i < v.length; i++) if (!m || v[i].close >= m.cierre) m = { fecha: v[i].date, cierre: v[i].close }
  return m
}
// §40 «Aguanta la corrección»: t = técnico del valor (con refFecha/cierreRef), spy = técnico del SPY con `pico`. Solo si los dos llegan
// a la MISMA fecha y el valor se midió desde el MISMO máximo del SPY (si no, sin dato: pulsa «Actualizar precios»).
//   caidaSpy = (cierre del SPY ÷ su cierre del máximo − 1) × 100 (≤ 0) · caidaValor = (cierre ÷ cierreRef − 1) × 100
//   aguanta = caidaValor − caidaSpy, en puntos. Ejemplo: SPY 600 → 552 (−8 %), valor 50 → 49 (−2 %): −2 − (−8) = +6 puntos.
// §381: si el SPY llega a un día más nuevo que el valor (la caché ya tiene la vela de hoy y el técnico del valor es de ayer), se usa el
// SPY medido HASTA el día del valor (spy.hasta, de tecnicoHasta), con su máximo de ese día.
export function aguantaDe(t, spy) {
  if (t && spy && t.fecha !== spy.fecha && spy.hasta?.[t.fecha]) spy = spy.hasta[t.fecha]
  const p = spy?.pico
  if (!t || !p || !(p.cierre > 0) || !(t.cierreRef > 0) || t.refFecha !== p.fecha || t.fecha !== spy.fecha) return null
  const caidaSpy = (spy.cierre / p.cierre - 1) * 100, caidaValor = (t.cierre / t.cierreRef - 1) * 100
  return { aguanta: caidaValor - caidaSpy, caidaSpy, caidaValor, desde: p.fecha }
}

// §381: el técnico del SPY (con su máximo) en cada una de sus últimas `n` velas, ANTERIORES a la última: { fecha: técnico }. Para
// comparar con valores cuyo técnico se calculó un día antes que los precios del SPY de la caché.
export const DIAS_HASTA = 30
export function tecnicoHasta(velas, n = DIAS_HASTA) {
  const v = (velas || []).filter(x => x && x.date && finito(x.close) && x.close > 0)
  const m = {}
  for (let k = Math.max(1, v.length - n); k < v.length; k++) { const t = tecnicoDe(v.slice(0, k), { pico: true }); if (t) m[t.fecha] = t }
  return m
}

function tecnicoBase(velas) {
  const v = (velas || []).filter(x => x && x.date && finito(x.close) && x.close > 0)
  const n = v.length
  if (!n) return null
  const u = v[n - 1]
  const ema = n >= 200 ? media(v, 'EMA', 200)[n - 1] : null
  const ema50 = n >= 50 ? media(v, 'EMA', 50)[n - 1] : null, ema20 = n >= 20 ? media(v, 'EMA', 20)[n - 1] : null
  let max52 = null
  if (n >= VELAS_52S) {
    max52 = -Infinity
    for (let i = n - VELAS_52S; i < n; i++) { const h = finito(v[i].high) && v[i].high > 0 ? v[i].high : v[i].close; if (h > max52) max52 = h }
  }
  let volMedio50 = null
  if (n > VELAS_VOLUMEN) {
    let s = 0, ok = true
    for (let i = n - 1 - VELAS_VOLUMEN; i < n - 1; i++) { const x = v[i].volume; if (!finito(x) || x < 0) { ok = false; break } s += x }
    if (ok) volMedio50 = s / VELAS_VOLUMEN
  }
  return {
    fecha: u.date, cierre: u.close, ema200: r(ema), ema50: r(ema50), ema20: r(ema20), max52: r(max52),
    volUlt: finito(u.volume) && u.volume >= 0 ? u.volume : null, volMedio50: r(volMedio50),
    cierre3m: n > VELAS_3M ? v[n - 1 - VELAS_3M].close : null,
    cierre6m: n > 2 * TRIMESTRE ? v[n - 1 - 2 * TRIMESTRE].close : null, cierre9m: n > 3 * TRIMESTRE ? v[n - 1 - 3 * TRIMESTRE].close : null,
    cierre12m: n > 4 * TRIMESTRE ? v[n - 1 - 4 * TRIMESTRE].close : null, velas: n,
  }
}

// Las cifras de los filtros a partir de lo guardado (t = tecnicoDe): en % o en veces; null si falta el dato.
//   emaDist: (cierre ÷ EMA 200 − 1) × 100 · ema50Dist / ema20Dist: lo mismo con la EMA 50 y la 20 · dist52: (máximo − cierre) ÷ máximo × 100 · rvol: volumen ÷ media de 50
//   var3m: (cierre ÷ cierre de hace 63 velas − 1) × 100
//   fr (§31): la rentabilidad PONDERADA de 12 meses, en %, con la MISMA fórmula que la fuerza relativa del catálogo (lib/fuerzaRelativa.js):
//     (0,4 × r(hoy, 3 m) + 0,2 × r(3 m, 6 m) + 0,2 × r(6 m, 9 m) + 0,2 × r(9 m, 12 m)) × 100, r(a, b) = cierre a ÷ cierre b − 1.
export function cifrasTecnicas(t) {
  if (!t) return { emaDist: null, ema50Dist: null, ema20Dist: null, dist52: null, rvol: null, var3m: null, fr: null }
  return {
    emaDist: t.ema200 > 0 ? (t.cierre / t.ema200 - 1) * 100 : null,
    ema50Dist: t.ema50 > 0 ? (t.cierre / t.ema50 - 1) * 100 : null,
    ema20Dist: t.ema20 > 0 ? (t.cierre / t.ema20 - 1) * 100 : null,
    dist52: t.max52 > 0 ? Math.max(0, (t.max52 - t.cierre) / t.max52 * 100) : null,
    rvol: t.volMedio50 > 0 && t.volUlt != null ? t.volUlt / t.volMedio50 : null,
    var3m: t.cierre3m > 0 ? (t.cierre / t.cierre3m - 1) * 100 : null,
    fr: rentabilidadPonderada(t),
  }
}
export function rentabilidadPonderada(t) {
  const p = [t?.cierre, t?.cierre3m, t?.cierre6m, t?.cierre9m, t?.cierre12m]
  if (!p.every(x => finito(x) && x > 0)) return null
  return 100 * (PESOS[0] * (p[0] / p[1] - 1) + PESOS[1] * (p[1] / p[2] - 1) + PESOS[2] * (p[2] / p[3] - 1) + PESOS[3] * (p[3] / p[4] - 1))
}
// §31: el PERCENTIL de la fuerza relativa (0–100) de cada empresa entre las del screener: entre las que tienen `fr` con la fecha de precios
// que tienen MÁS empresas (normalmente todas, tras «Actualizar precios»; las de otra fecha compararían periodos distintos: sin dato, y su
// tooltip pide actualizar; con empate, la más reciente), con el mismo cálculo que el catálogo (percentilEn: por debajo
// + ½ de las iguales, ÷ cuántas son). Recibe la lista con `t` (conTecnico) y devuelve otra con t.frPct y t.frN (con cuántas se compara).
// Ejemplo: 4 empresas con 10, 20, 30 y 40: la de 30 tiene 2 por debajo y ella misma igual → (2 + 0,5) ÷ 4 = 62,5.
export function conFuerzaRelativa(lista) {
  const cuenta = new Map()
  for (const e of lista || []) if (e.t?.fr != null && e.tecnico?.fecha) cuenta.set(e.tecnico.fecha, (cuenta.get(e.tecnico.fecha) || 0) + 1)
  let fecha = null
  for (const [f, k] of cuenta) if (!fecha || k > cuenta.get(fecha) || (k === cuenta.get(fecha) && f > fecha)) fecha = f
  const dist = (lista || []).filter(e => e.t?.fr != null && e.tecnico?.fecha === fecha).map(e => e.t.fr).sort((a, b) => a - b)
  return (lista || []).map(e => {
    const ok = e.t?.fr != null && e.tecnico?.fecha === fecha
    return { ...e, t: { ...e.t, frPct: ok ? percentilEn(dist, e.t.fr) : null, frN: ok ? dist.length : null, frFecha: fecha } }
  })
}

// Fuerza del sector de una empresa: variación en 3 meses de su ETF − la del SPY, en puntos. ref = { simbolo: tecnico } de
// REFERENCIAS_TECNICO. Solo si las dos llegan a la MISMA fecha (si no, se compararían periodos distintos).
export function fuerzaSector(sector, ref) {
  const etf = ETF_SECTOR[sector]
  const a = etf && ref?.[etf], b = ref?.[MERCADO]
  if (!a || !b || a.fecha !== b.fecha) return null
  const va = cifrasTecnicas(a).var3m, vb = cifrasTecnicas(b).var3m
  return va != null && vb != null ? va - vb : null
}

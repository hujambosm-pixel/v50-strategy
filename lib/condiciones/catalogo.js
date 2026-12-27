// lib/condiciones/catalogo.js — las condiciones de NIVEL del catálogo único (commit 3 del plan de docs/catalogo-condiciones.md).
// Puro. Cada condición: { id, nombre, tipo: 'nivel', parametros (declarados: el editor pinta el formulario con ellos),
// valida(p) → [errores], frase(p), calentamiento(p) → velas, serie(velas, p, ctx) → [true | false | null] }.
//
// REGLAS (las de §2 y §7 del documento): el valor en t usa solo las velas hasta el cierre de t; «sin dato» (null) cuando
// falta el indicador o el precio (calentamiento, dato ausente o no válido; volumen 0 = no válido); comparaciones ESTRICTAS
// (>, <). El evento («cruza») no es una condición del catálogo sino un combinador (lib/condiciones/nucleo.js: cruza).
// Los indicadores, con su caché: lib/condiciones/indicadores.js.
//
// Las señales del laboratorio (lib/senales.js) se construyen con estas condiciones y conservan su id, sus parámetros y su
// frase: las huellas de los lotes no cambian y sus series son las mismas.
import { media, rsi, rsiMedia, maximoPrevio, precios, memo, atr, minimoPrevio, maximoHasta, macd, impulseMacd, bollinger, ultimoSwing, swingsCrecientes, estructuraAlcistaSwing, supertrend, lineaBajista, falsaRupturaDe } from './indicadores'
import { validaDeclarados, alineaReferencia } from './nucleo'
import { calcSMAEstricta } from '../indicadores'
import { semanalesDesdeDiarias, lunesDeSemana } from '../velasSemanales'
import { BASE_DEFECTO, serieBaseFormada, serieRupturaBase, VELAS_52_SEMANAS } from './baseAjustada'
import { TAZA_DEFECTO, PIVOTE_DEFECTO, serieTazaFormada, serieRupturaTaza, seriePivote } from './setups'
import { BANDERA_DEFECTO, serieBanderaFormada, serieRupturaBandera } from './bandera'
import { RETROCESO_DEFECTO, serieRetrocesoFormada, serieRupturaRetroceso } from './retroceso'
import { TRIANGULO_DEFECTO, TIPOS_TRIANGULO, serieTrianguloFormado, serieRupturaTriangulo } from './triangulo'
import { ESTRUCTURA_DEFECTO, serieEstructuraFormada, serieRupturaEstructura } from './estructura'
import { BASE_PLANA_DEFECTO, serieBasePlanaFormada, serieRupturaBasePlana } from './baseplana'
import { VCP_DEFECTO, serieVcpFormada, serieRupturaVcp } from './vcp'

const fmtNum = (x) => String(x).replace('.', ',')
const LADOS = ['encima', 'debajo']
const pMedia = (prefijo, etiqueta, tipo, periodo, max = 1000) => [
  { clave: `tipo${prefijo}`, etiqueta: `Tipo de ${etiqueta}`, tipo: 'opcion', defecto: tipo, opciones: ['EMA', 'SMA'] },
  { clave: `periodo${prefijo}`, etiqueta: `Periodo de ${etiqueta}`, tipo: 'entero', defecto: periodo, min: 1, max, unidad: 'velas' },
]
const pLado = (defecto = 'encima') => ({ clave: 'lado', etiqueta: 'Lado', tipo: 'opcion', defecto, opciones: LADOS })
// comparacion (V9.1012, opcional): '>' (por defecto, estricta: el empate no cuenta) o '≥' (el empate cuenta). La no
// estricta existe para reproducir estrategias antiguas que comparaban así (el cruce de la 1 V50: EMA rápida ≥ lenta).
const compara = (a, b, lado, comparacion) => comparacion === '≥'
  ? (lado === 'debajo' ? a <= b : a >= b)
  : (lado === 'debajo' ? a < b : a > b)
const pComparacion = { clave: 'comparacion', etiqueta: 'Comparación', tipo: 'opcion', defecto: '>', opciones: ['>', '≥'], opcional: true,
  ayuda: '«≥» cuenta el empate como cumplido. Déjalo en «>» salvo para reproducir una estrategia antigua.' }
const define = (c) => ({ ...c, tipo: 'nivel', valida: c.valida || ((p) => validaDeclarados(c.parametros, p)) })

// Precio (cierre) frente a su media: cierre[t] > media[t] (encima) o < (debajo).
export const precioVsMedia = define({
  id: 'precioVsMedia', nombre: 'Precio frente a la media',
  parametros: [...pMedia('', 'la media', 'SMA', 200), pLado(), pComparacion],
  frase: (p) => `el cierre está por ${p.lado === 'debajo' ? 'debajo' : 'encima'} de su ${p.tipo} de ${p.periodo}${p.comparacion === '≥' ? ' (o en ella)' : ''}`,
  calentamiento: (p) => p.periodo,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), m = media(velas, p.tipo, p.periodo)
    return velas.map((_, t) => c[t] != null && m[t] != null ? compara(c[t], m[t], p.lado, p.comparacion) : null)
  },
})

// Dos medias: rápida[t] > lenta[t] (o <, con lado «debajo»).
export const mediaVsMedia = define({
  id: 'mediaVsMedia', nombre: 'Una media frente a otra',
  parametros: [...pMedia('Rapida', 'la media rápida', 'EMA', 10), ...pMedia('Lenta', 'la media lenta', 'EMA', 11), pLado(), pComparacion],
  valida: (p) => {
    const e = validaDeclarados(mediaVsMedia.parametros, p)
    if (!e.length && !(p.periodoRapida < p.periodoLenta)) e.push('El periodo de la media rápida tiene que ser menor que el de la lenta.')
    return e
  },
  frase: (p) => `la ${p.tipoRapida} de ${p.periodoRapida} está por ${p.lado === 'debajo' ? 'debajo' : 'encima'} de la ${p.tipoLenta} de ${p.periodoLenta}${p.comparacion === '≥' ? ' (o igual)' : ''}`,
  calentamiento: (p) => Math.max(p.periodoRapida, p.periodoLenta),
  serie: (velas, p) => {
    const r = media(velas, p.tipoRapida, p.periodoRapida), l = media(velas, p.tipoLenta, p.periodoLenta)
    return velas.map((_, t) => r[t] != null && l[t] != null ? compara(r[t], l[t], p.lado, p.comparacion) : null)
  },
})

// RSI de Wilder frente a un nivel: RSI[t] > umbral (encima) o < (debajo).
export const rsiNivel = define({
  id: 'rsiNivel', nombre: 'RSI frente a un nivel',
  parametros: [
    { clave: 'periodo', etiqueta: 'Periodo del RSI', tipo: 'entero', defecto: 14, min: 1, max: 100, unidad: 'velas' },
    { clave: 'umbral', etiqueta: 'Nivel', tipo: 'numero', defecto: 50, min: 0, max: 100 },
    pLado(),
  ],
  frase: (p) => `el RSI de ${p.periodo} está por ${p.lado === 'debajo' ? 'debajo' : 'encima'} de ${fmtNum(p.umbral)}`,
  calentamiento: (p) => p.periodo + 1,
  serie: (velas, p) => {
    const r = rsi(velas, p.periodo)
    return velas.map((_, t) => r[t] != null ? compara(r[t], p.umbral, p.lado) : null)
  },
})

// §300 (P2): el RSI frente a su propia media (SMA de N velas del RSI). Con «cruza», el día en que la cruza.
const pRsiMedia = [
  { clave: 'periodo', etiqueta: 'Periodo del RSI', tipo: 'entero', defecto: 14, min: 1, max: 100, unidad: 'velas' },
  { clave: 'n', etiqueta: 'Velas de su media', tipo: 'entero', defecto: 9, min: 1, max: 200, unidad: 'velas' },
]
export const rsiMediaCond = define({
  id: 'rsiMedia', nombre: 'RSI frente a su media',
  parametros: [...pRsiMedia, pLado()],
  frase: (p) => `el RSI de ${p.periodo} está por ${p.lado === 'debajo' ? 'debajo' : 'encima'} de su media de ${p.n} velas`,
  calentamiento: (p) => p.periodo + p.n,
  serie: (velas, p) => {
    const r = rsi(velas, p.periodo), m = rsiMedia(velas, p.periodo, p.n)
    return velas.map((_, t) => r[t] != null && m[t] != null ? compara(r[t], m[t], p.lado) : null)
  },
})
// §300 (P2): «a punto de cruzar su media» (pre-cruce). alAlza: el RSI va por DEBAJO de su media, a N puntos o menos, y sube frente a
// la vela anterior. aLaBaja: por ENCIMA, a N puntos o menos, y baja. Ejemplo: RSI 41, su media 43, ayer 39 → al alza, a 2 puntos.
export const SENTIDOS_PRECRUCE = Object.freeze(['alAlza', 'aLaBaja'])
export const NOMBRES_PRECRUCE = Object.freeze({ alAlza: 'al alza (por debajo y subiendo)', aLaBaja: 'a la baja (por encima y bajando)' })
export const rsiCercaMedia = define({
  id: 'rsiCercaMedia', nombre: 'RSI a punto de cruzar su media',
  parametros: [...pRsiMedia, { clave: 'puntos', etiqueta: 'Distancia', tipo: 'numero', defecto: 2, min: 0, max: 100, unidad: 'puntos' },
    { clave: 'sentido', etiqueta: 'Hacia dónde', tipo: 'opcion', defecto: 'alAlza', opciones: SENTIDOS_PRECRUCE, nombres: NOMBRES_PRECRUCE }],
  frase: (p) => `el RSI de ${p.periodo} está a ${fmtNum(p.puntos)} puntos o menos de cruzar ${p.sentido === 'aLaBaja' ? 'a la baja' : 'al alza'} su media de ${p.n} velas`,
  calentamiento: (p) => p.periodo + p.n,
  serie: (velas, p) => {
    const r = rsi(velas, p.periodo), m = rsiMedia(velas, p.periodo, p.n), baja = p.sentido === 'aLaBaja'
    return velas.map((_, t) => {
      if (t < 1 || r[t] == null || r[t - 1] == null || m[t] == null) return null
      return baja ? r[t] > m[t] && r[t] - m[t] <= p.puntos && r[t] < r[t - 1] : r[t] < m[t] && m[t] - r[t] <= p.puntos && r[t] > r[t - 1]
    })
  },
})

// Nuevo máximo de N velas: cierre[t] > el mayor de los máximos de t−N … t−1 (sin la vela t).
export const nuevoMaximo = define({
  id: 'nuevoMaximo', nombre: 'Nuevo máximo de N velas',
  parametros: [{ clave: 'n', etiqueta: 'Velas anteriores', tipo: 'entero', defecto: 20, min: 1, max: 1000, unidad: 'velas' }],
  frase: (p) => `el cierre supera el máximo de las ${p.n} velas anteriores`,
  calentamiento: (p) => p.n,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), mx = maximoPrevio(velas, p.n)
    return velas.map((_, t) => c[t] != null && mx[t] != null ? c[t] > mx[t] : null)
  },
})

// Volumen alto: volumen[t] > k × la media del volumen de las N velas anteriores (t−N … t−1). Volumen 0 = sin dato.
// AVISO (para el editor): en índices (^GSPC, ^NDX…) y en algunos ETF el volumen de Yahoo no es fiable.
export const volumenAlto = define({
  id: 'volumenAlto', nombre: 'Volumen alto',
  aviso: 'En índices y en algunos ETF el volumen de Yahoo no es fiable: no uses esta condición ahí.',
  parametros: [
    { clave: 'k', etiqueta: 'Veces la media', tipo: 'numero', defecto: 1.5, min: 0, max: 100, unidad: 'veces' },
    { clave: 'n', etiqueta: 'Velas de la media', tipo: 'entero', defecto: 20, min: 1, max: 500, unidad: 'velas' },
  ],
  frase: (p) => `el volumen supera ${fmtNum(p.k)} veces la media de las ${p.n} velas anteriores`,
  calentamiento: (p) => p.n + 1,
  serie: (velas, p) => {
    const v = precios(velas, 'volume')   // volumen > 0 y finito; 0 cuenta como no válido
    const mPrev = memo(velas, `volMediaPrevia|${p.n}`, () => {
      const m = calcSMAEstricta(v, p.n)   // m[t] = media de t−n+1 … t → la de las n anteriores a t es m[t−1]
      return velas.map((_, t) => t >= 1 ? m[t - 1] : null)
    })
    return velas.map((_, t) => v[t] != null && mPrev[t] != null ? v[t] > p.k * mPrev[t] : null)
  },
})

// Caída desde el máximo (la de CARTERA_1, movida tal cual de lib/laboratorioCartera.js en V9.1002). Sobre los cierres c:
// M[t] = máximo de cierre de t−ventana+1 … t (el último día con ese máximo); si[t]: el mínimo de cierre desde ese día hasta
// t está al menos pct % por debajo de M[t] («está, o ha estado desde el máximo, al menos pct % por debajo sin haberlo
// vuelto a superar»; ninguno lo supera: es el máximo de la ventana). Antes de la ventana completa, M null y si false: así la
// usa la máquina de estados de la cartera, que mira si[t] y M[t] (el máximo de referencia).
export function caidaDesdeMaximoPrep(c, p) {
  const n = c.length, M = new Array(n).fill(null), si = new Array(n).fill(false)
  for (let t = p.ventana - 1; t < n; t++) {
    let m = -Infinity, j = -1
    for (let i = t - p.ventana + 1; i <= t; i++) if (c[i] >= m) { m = c[i]; j = i }
    let mn = Infinity
    for (let i = j; i <= t; i++) if (c[i] < mn) mn = c[i]
    M[t] = m; si[t] = mn <= m * (1 - p.pct / 100)
  }
  return { M, si }
}
// Como condición del catálogo: «sin dato» antes de la ventana completa y si falta algún cierre en la ventana.
export const caidaDesdeMaximo = define({
  id: 'caidaDesdeMaximo', nombre: 'Caída desde el máximo de N velas',
  parametros: [
    { clave: 'ventana', etiqueta: 'Velas del máximo', tipo: 'entero', defecto: 252, min: 2, max: 2000, unidad: 'velas' },
    { clave: 'pct', etiqueta: 'Caída', tipo: 'numero', defecto: 10, min: 0, max: 100, unidad: '%' },
  ],
  frase: (p) => `el cierre está, o ha estado desde el máximo de cierre de las últimas ${p.ventana} velas, al menos un ${fmtNum(p.pct)} % por debajo de ese máximo sin haberlo vuelto a superar`,
  calentamiento: (p) => p.ventana,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), { si } = memo(velas, `caida|${p.ventana}|${p.pct}`, () => caidaDesdeMaximoPrep(c, p))
    let malos = 0
    return velas.map((_, t) => {
      if (c[t] == null) malos++
      if (t >= p.ventana && c[t - p.ventana] == null) malos--
      return t < p.ventana - 1 || malos > 0 ? null : si[t]
    })
  },
})

// §192: caída desde el MÁXIMO HISTÓRICO (para el bloque «Con pesos»; vale también en las estrategias). Como la anterior, pero el
// máximo es el cierre más alto desde el primer dato que hay (el último día con ese máximo): M[t] = máx(c[0…t]); si[t]: el mínimo
// de cierre desde ese día hasta t está al menos pct % por debajo de M[t]. Sigue cumpliéndose hasta que un cierre supere M.
// Un cierre que falta no cuenta (ni sube el máximo ni lo baja) y ese día es «sin dato». Pide TODA la historia: su calentamiento
// es HISTORIA_COMPLETA velas (quien carga recibe las que haya: lib/periodo.js recortaConCalentamiento toma lo que existe).
export const HISTORIA_COMPLETA = 15000
export function caidaDesdeMaximoHistoricoPrep(c, p) {
  const n = c.length, M = new Array(n).fill(null), si = new Array(n).fill(null)
  let m = null, mn = null
  for (let t = 0; t < n; t++) {
    if (c[t] != null) { if (m == null || c[t] >= m) { m = c[t]; mn = c[t] } else if (c[t] < mn) mn = c[t] }
    M[t] = m
    si[t] = c[t] == null || m == null ? null : mn <= m * (1 - p.pct / 100)
  }
  return { M, si }
}
export const caidaDesdeMaximoHistorico = define({
  id: 'caidaDesdeMaximoHistorico', nombre: 'Caída desde el máximo histórico',
  parametros: [{ clave: 'pct', etiqueta: 'Caída', tipo: 'numero', defecto: 40, min: 0, max: 100, unidad: '%' }],
  frase: (p) => `el cierre está, o ha estado desde su máximo histórico de cierre, al menos un ${fmtNum(p.pct)} % por debajo de ese máximo sin haberlo vuelto a superar`,
  calentamiento: () => HISTORIA_COMPLETA,
  serie: (velas, p) => {
    const c = precios(velas, 'close')
    return memo(velas, `caidaHist|${p.pct}`, () => caidaDesdeMaximoHistoricoPrep(c, p)).si.slice()
  },
})

// §280: EN SU MÁXIMO HISTÓRICO. Se cumple cuando el cierre es el más alto desde el primer dato que hay (o, con margen, está a menos de
// ese % del cierre más alto): si[t] = c[t] ≥ M[t] × (1 − margen / 100), con M[t] = máx(c[0…t]) (el de hoy incluido: un cierre que iguala
// o supera el máximo anterior lo cumple). Un cierre que falta: sin dato (no cambia M). Pide toda la historia, como la caída de arriba.
// Ej.: cierres 100, 120, 110, 120, 125: sí, sí, no, sí, sí; con margen 10 %, el 110 también (≥ 120 × 0,9 = 108).
export function enMaximoHistoricoPrep(c, p) {
  const n = c.length, si = new Array(n).fill(null), f = 1 - (Number(p.margen) || 0) / 100
  let m = null
  for (let t = 0; t < n; t++) {
    if (c[t] == null) continue
    if (m == null || c[t] > m) m = c[t]
    si[t] = c[t] >= m * f - 1e-12 * Math.abs(m)
  }
  return si
}
export const enMaximoHistorico = define({
  id: 'enMaximoHistorico', nombre: 'En su máximo histórico',
  parametros: [{ clave: 'margen', etiqueta: 'Margen', tipo: 'numero', defecto: 0, min: 0, max: 50, unidad: '%' }],
  frase: (p) => Number(p.margen) > 0 ? `el cierre está a menos de un ${fmtNum(p.margen)} % de su máximo histórico de cierre` : 'el cierre está en su máximo histórico (iguala o supera el cierre más alto de toda su historia)',
  calentamiento: () => HISTORIA_COMPLETA,
  serie: (velas, p) => {
    const c = precios(velas, 'close')
    return memo(velas, `enMaxHist|${Number(p.margen) || 0}`, () => enMaximoHistoricoPrep(c, p)).slice()
  },
})

// §192: la PRIMERA VELA de un mes, trimestre o año. Solo mira la fecha de la vela y la de la anterior (nada del futuro): se cumple
// cuando la vela es de un periodo distinto que la anterior. Como todas, se mira al cierre y se actúa a la apertura de la siguiente
// (en diario, la segunda sesión del periodo). En velas semanales (todas en lunes, lib/velasSemanales.js) la semana es del periodo
// de su JUEVES (como la norma ISO): la del lunes 29/12/2025 al viernes 02/01/2026 es la primera de 2026. La primera vela, sin dato.
const PERIODOS_CALENDARIO = ['mes', 'trimestre', 'anio']
const DIA_MS = 864e5
export const clavePeriodo = (fecha, cada, semanal = false) => {
  const d = new Date(Date.parse(fecha) + (semanal ? 3 * DIA_MS : 0))
  if (Number.isNaN(d.getTime())) return null
  const y = d.getUTCFullYear(), m = d.getUTCMonth()
  return cada === 'mes' ? `${y}-${m}` : cada === 'trimestre' ? `${y}-T${Math.floor(m / 3)}` : String(y)
}
const todasEnLunes = (velas) => velas.length > 1 && velas.every(v => typeof v?.date === 'string' && new Date(Date.parse(v.date)).getUTCDay() === 1)
export const primeraVelaPeriodo = define({
  id: 'primeraVelaPeriodo', nombre: 'Primera vela del mes, trimestre o año',
  parametros: [{ clave: 'cada', etiqueta: 'Periodo', tipo: 'opcion', defecto: 'anio', opciones: PERIODOS_CALENDARIO, nombres: { mes: 'mes', trimestre: 'trimestre', anio: 'año' } }],
  frase: (p) => `es la primera vela de ${p.cada === 'mes' ? 'un mes' : p.cada === 'trimestre' ? 'un trimestre' : 'un año'} nuevo`,
  calentamiento: () => 1,
  serie: (velas, p) => memo(velas, `primeraVela|${p.cada}`, () => {
    const sem = todasEnLunes(velas), k = velas.map(v => clavePeriodo(v?.date, p.cada, sem))
    return velas.map((_, t) => t === 0 || k[t] == null || k[t - 1] == null ? null : k[t] !== k[t - 1])
  }).slice(),
})

// §438: SIEMPRE. Para «Buy&Hold»: compra en cuanto puede. Se cumple en toda vela con cierre.
// Al azar (§461): un SORTEO por vela, una de cada «cada» de media. El número sale de la fecha, el sorteo elegido y la forma de la vela
// (cierre ÷ apertura, que no cambia con los splits y hace distinto cada valor): el mismo sorteo da siempre lo mismo y no mira el futuro.
export const alAzar = define({
  id: 'alAzar', nombre: 'Al azar',
  parametros: [{ clave: 'cada', etiqueta: 'Una de cada N velas, de media', tipo: 'entero', defecto: 20, min: 2, max: 1000, unidad: 'velas' }, { clave: 'sorteo', etiqueta: 'Número de sorteo', tipo: 'entero', defecto: 1, min: 1, max: 9999 }],
  frase: (p) => `sale por sorteo, una de cada ${p.cada} velas de media (sorteo ${p.sorteo})`,
  calentamiento: () => 1,
  serie: (velas, p) => velas.map(v => {
    if (!v || v.close == null || !v.date) return null
    const s = `${p.sorteo}|${v.date}|${v.open > 0 ? Math.round(v.close / v.open * 1e4) : 0}`
    let h = 2166136261
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909)
    return ((h ^ h >>> 16) >>> 0) / 4294967296 < 1 / p.cada
  }),
})
export const siempre = define({
  id: 'siempre', nombre: 'Siempre (comprar y mantener)', parametros: [], frase: () => 'siempre', calentamiento: () => 1,
  serie: (velas) => precios(velas, 'close').map(c => c != null ? true : null),
})

// ── Evaluación SEMANAL con velas semanales reales (decisión 7) ──
// La condición `c` calculada en las velas SEMANALES (lib/velasSemanales.js, de las diarias) y puesta en el día que CIERRA
// cada semana: el día t cierra su semana si la vela diaria siguiente es de otra semana (el calendario se sabe de antemano);
// la última vela no se da por cerrada. El resto de los días, «sin dato» (ahí no se evalúa). Comprobado en V9.1002 con el QQQ
// 2005–2026 y 26 medias: en todos los cierres de semana, la misma media que mediaSemanal de la cartera.
export function enSemanal(c, velas, p) {
  return memo(velas, `semanal|${c.id}|${JSON.stringify(p)}`, () => {
    const sem = semanalesDesdeDiarias(velas), s = c.serie(sem, p), k = Object.fromEntries(sem.map((w, j) => [w.date, j]))
    const out = velas.map(() => null)
    for (let t = 0; t < velas.length - 1; t++) {
      const lunes = lunesDeSemana(velas[t].date)
      if (lunesDeSemana(velas[t + 1].date) !== lunes && k[lunes] != null) out[t] = s[k[lunes]]
    }
    return out
  })
}

// ── Activo de referencia (decisión 3) ──
// La condición `c` calculada en las velas de la REFERENCIA (en sus sesiones) y llevada a las fechas del activo con
// alineaReferencia: en cada fecha, el último valor de la referencia con fecha <= la del activo (mismoDia; con una referencia
// que cierra más tarde que el activo hay que pasar mismoDia: false). Sin velas de la referencia, todo «sin dato».
export function enReferencia(c, velas, velasRef, p, { mismoDia = true } = {}) {
  if (!velasRef?.length) return velas.map(() => null)
  const s = memo(velasRef, `nivel|${c.id}|${JSON.stringify(p)}`, () => c.serie(velasRef, p))
  return alineaReferencia(velas.map(v => v.date), velasRef.map(v => v.date), s, { mismoDia })
}

// ── Condiciones nuevas del Builder (V9.1047; docs/builder.md, §13) ──
// Solo usan lo que el motor ya calcula: las medias, el RSI, el ATR, el MACD y las bandas de Bollinger de lib/backtester.js
// (con la caché de lib/condiciones/indicadores.js), la media del volumen de volumenAlto y los precios de las velas. Las de
// arriba no cambian. Mismas reglas: «sin dato» si falta el indicador o un precio; comparaciones ESTRICTAS. Las que comparan
// un % se escriben sin dividir (c × 100 > ref × (100 + X)) para que el caso justo en el nivel no dependa del redondeo.
const pVelas = (clave, etiqueta, defecto, max = 1000, min = 1) => ({ clave, etiqueta, tipo: 'entero', defecto, min, max, unidad: 'velas' })
const pLadoTexto = (p, si, no) => p.lado === 'debajo' ? no : si

// La media sube (o baja): media[t] > media[t−n] (encima) o < (debajo).
export const mediaPendiente = define({
  id: 'mediaPendiente', nombre: 'La media sube o baja',
  parametros: [...pMedia('', 'la media', 'SMA', 50), pVelas('n', 'Velas atrás', 5, 500), pLado()],
  frase: (p) => `la ${p.tipo} de ${p.periodo} está por ${pLadoTexto(p, 'encima', 'debajo')} de su valor de hace ${p.n} velas`,
  calentamiento: (p) => p.periodo + p.n,
  serie: (velas, p) => {
    const m = media(velas, p.tipo, p.periodo)
    return velas.map((_, t) => t >= p.n && m[t] != null && m[t - p.n] != null ? compara(m[t], m[t - p.n], p.lado) : null)
  },
})

// El cierre cerca de su media: |cierre[t] − media[t]| < pct % de media[t] (hacia arriba o hacia abajo).
export const distanciaMedia = define({
  id: 'distanciaMedia', nombre: 'Cierre cerca de su media',
  parametros: [...pMedia('', 'la media', 'SMA', 20), { clave: 'pct', etiqueta: 'Distancia', tipo: 'numero', defecto: 3, min: 0.1, max: 100, unidad: '%' }],
  frase: (p) => `el cierre está a menos de un ${fmtNum(p.pct)} % de su ${p.tipo} de ${p.periodo}`,
  calentamiento: (p) => p.periodo,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), m = media(velas, p.tipo, p.periodo)
    return velas.map((_, t) => c[t] != null && m[t] != null ? Math.abs(c[t] - m[t]) * 100 < m[t] * p.pct : null)
  },
})

// El cierre frente al de hace n velas: cierre[t] > cierre[t−n] (encima) o < (debajo).
export const cambioPrecio = define({
  id: 'cambioPrecio', nombre: 'Cierre frente al de hace N velas',
  parametros: [pVelas('n', 'Velas atrás', 5, 1000), pLado()],
  frase: (p) => `el cierre está por ${pLadoTexto(p, 'encima', 'debajo')} del de hace ${p.n} velas`,
  calentamiento: (p) => p.n,
  serie: (velas, p) => {
    const c = precios(velas, 'close')
    return velas.map((_, t) => t >= p.n && c[t] != null && c[t - p.n] != null ? compara(c[t], c[t - p.n], p.lado) : null)
  },
})

// ROC: el cambio del cierre en n velas, en %, frente a un nivel: (cierre[t] / cierre[t−n] − 1) × 100 > umbral (o <).
export const rocNivel = define({
  id: 'rocNivel', nombre: 'ROC (cambio en % en N velas) frente a un nivel',
  parametros: [pVelas('n', 'Velas', 10, 1000), { clave: 'umbral', etiqueta: 'Nivel', tipo: 'numero', defecto: 5, min: -100, max: 1000, unidad: '%' }, pLado()],
  frase: (p) => `el cambio del cierre en ${p.n} velas está por ${pLadoTexto(p, 'encima', 'debajo')} de ${fmtNum(p.umbral)} %`,
  calentamiento: (p) => p.n,
  serie: (velas, p) => {
    const c = precios(velas, 'close')
    return velas.map((_, t) => t >= p.n && c[t] != null && c[t - p.n] != null ? compara(c[t] * 100, c[t - p.n] * (100 + p.umbral), p.lado) : null)
  },
})

// MACD (calcMACD): la línea frente a su señal, o frente a 0.
const pMacd = (conSenal) => [
  { clave: 'rapida', etiqueta: 'Velas de la media rápida', tipo: 'entero', defecto: 12, min: 1, max: 500, unidad: 'velas' },
  { clave: 'lenta', etiqueta: 'Velas de la media lenta', tipo: 'entero', defecto: 26, min: 2, max: 1000, unidad: 'velas' },
  ...(conSenal ? [{ clave: 'senal', etiqueta: 'Velas de la señal', tipo: 'entero', defecto: 9, min: 1, max: 500, unidad: 'velas' }] : []),
  pLado(),
]
const validaMacd = (c) => (p) => {
  const e = validaDeclarados(c.parametros, p)
  if (!e.length && !(p.rapida < p.lenta)) e.push('La media rápida del MACD tiene que ser más corta que la lenta.')
  return e
}
export const macdSenal = define({
  id: 'macdSenal', nombre: 'MACD frente a su señal',
  parametros: pMacd(true),
  valida: (p) => validaMacd(macdSenal)(p),
  frase: (p) => `el MACD (${p.rapida}, ${p.lenta}, ${p.senal}) está por ${pLadoTexto(p, 'encima', 'debajo')} de su señal`,
  calentamiento: (p) => Math.max(p.rapida, p.lenta) + p.senal,
  serie: (velas, p) => {
    const { linea, senal } = macd(velas, p.rapida, p.lenta, p.senal)
    return velas.map((_, t) => linea[t] != null && senal[t] != null ? compara(linea[t], senal[t], p.lado) : null)
  },
})
export const macdCero = define({
  id: 'macdCero', nombre: 'MACD frente a 0',
  parametros: pMacd(false),
  valida: (p) => validaMacd(macdCero)(p),
  frase: (p) => `el MACD (${p.rapida}, ${p.lenta}) está por ${pLadoTexto(p, 'encima', 'debajo')} de 0`,
  calentamiento: (p) => Math.max(p.rapida, p.lenta),
  serie: (velas, p) => {
    const { linea } = macd(velas, p.rapida, p.lenta, 9)   // la línea no depende de la señal
    return velas.map((_, t) => linea[t] != null ? compara(linea[t], 0, p.lado) : null)
  },
})

// §299 (P3): el HISTOGRAMA del MACD (MACD − señal) frente a la vela anterior. h = histograma de hoy, a = el de ayer:
//   verdeFuerte h > 0 y h > a · verdeDebil h > 0 y h ≤ a · rojoFuerte h < 0 y h < a · rojoDebil h < 0 y h ≥ a · crece h > a · decrece h < a.
export const ESTADOS_HISTOGRAMA = Object.freeze(['verdeFuerte', 'verdeDebil', 'rojoFuerte', 'rojoDebil', 'crece', 'decrece'])
export const NOMBRES_HISTOGRAMA = Object.freeze({ verdeFuerte: 'verde fuerte (positivo y crece)', verdeDebil: 'verde débil (positivo y decrece)',
  rojoFuerte: 'rojo fuerte (negativo y decrece)', rojoDebil: 'rojo débil (negativo y crece)', crece: 'creciendo', decrece: 'decreciendo' })
export const macdHistograma = define({
  id: 'macdHistograma', nombre: 'Histograma del MACD',
  parametros: [...pMacd(true).filter(d => d.clave !== 'lado'), { clave: 'estado', etiqueta: 'Cómo está', tipo: 'opcion', defecto: 'verdeFuerte', opciones: ESTADOS_HISTOGRAMA, nombres: NOMBRES_HISTOGRAMA }],
  valida: (p) => validaMacd(macdHistograma)(p),
  frase: (p) => `el histograma del MACD (${p.rapida}, ${p.lenta}, ${p.senal}) está ${NOMBRES_HISTOGRAMA[p.estado] || p.estado}`,
  calentamiento: (p) => Math.max(p.rapida, p.lenta) + p.senal + 1,
  serie: (velas, p) => {
    const { linea, senal } = macd(velas, p.rapida, p.lenta, p.senal)
    const h = velas.map((_, t) => linea[t] != null && senal[t] != null ? linea[t] - senal[t] : null)
    return velas.map((_, t) => {
      if (t < 1 || h[t] == null || h[t - 1] == null) return null
      const x = h[t], a = h[t - 1]
      switch (p.estado) {
        case 'verdeFuerte': return x > 0 && x > a
        case 'verdeDebil': return x > 0 && x <= a
        case 'rojoFuerte': return x < 0 && x < a
        case 'rojoDebil': return x < 0 && x >= a
        case 'crece': return x > a
        case 'decrece': return x < a
        default: return null
      }
    })
  },
})
// §299 (P3): la LÍNEA del MACD sube (encima: hoy > ayer) o baja (debajo: hoy < ayer). Con «cruza», el día en que GIRA.
export const macdPendiente = define({
  id: 'macdPendiente', nombre: 'La línea del MACD sube o baja',
  parametros: pMacd(false),
  valida: (p) => validaMacd(macdPendiente)(p),
  frase: (p) => `la línea del MACD (${p.rapida}, ${p.lenta}) ${p.lado === 'debajo' ? 'baja' : 'sube'} frente a la vela anterior`,
  calentamiento: (p) => Math.max(p.rapida, p.lenta) + 1,
  serie: (velas, p) => {
    const { linea } = macd(velas, p.rapida, p.lenta, 9)
    return velas.map((_, t) => t >= 1 && linea[t] != null && linea[t - 1] != null ? compara(linea[t], linea[t - 1], p.lado) : null)
  },
})

// §443: IMPULSE MACD (indicadores.js). «sube» y «baja»: hacia dónde se movió la última vez que cambió (si repite valor, p. ej. varias velas
// en 0, sigue igual). positivo / negativo: fuera de su banda por arriba o por abajo; plano: 0, sin tendencia clara.
export const ESTADOS_IMPULSE = Object.freeze(['sube', 'baja', 'positivo', 'negativo', 'plano', 'sobreSenal', 'bajoSenal'])
export const NOMBRES_IMPULSE = Object.freeze({ sube: 'sube', baja: 'baja', positivo: 'por encima de 0', negativo: 'por debajo de 0', plano: 'en 0 (sin tendencia clara)', sobreSenal: 'por encima de su señal', bajoSenal: 'por debajo de su señal' })
const FRASE_IMPULSE = { sube: 'sube', baja: 'baja' }
export const fraseImpulse = (e) => FRASE_IMPULSE[e] || `está ${NOMBRES_IMPULSE[e] || e}`
export const impulse = define({
  id: 'impulse', nombre: 'Impulse MACD',
  parametros: [{ clave: 'n', etiqueta: 'Velas de las medias', tipo: 'entero', defecto: 34, min: 2, max: 500, unidad: 'velas' }, { clave: 'senal', etiqueta: 'Velas de la señal', tipo: 'entero', defecto: 9, min: 1, max: 200, unidad: 'velas' },
    { clave: 'estado', etiqueta: 'Cómo está', tipo: 'opcion', defecto: 'sube', opciones: ESTADOS_IMPULSE, nombres: NOMBRES_IMPULSE }],
  frase: (p) => `el Impulse MACD (${p.n}, ${p.senal}) ${fraseImpulse(p.estado)}`,
  calentamiento: (p) => 2 * p.n + p.senal,
  serie: (velas, p) => {
    const { linea, senal } = impulseMacd(velas, p.n, p.senal)
    let dir = null
    return velas.map((_, t) => {
      const x = linea[t], a = t ? linea[t - 1] : null, s = senal[t]
      if (x != null && a != null && x !== a) dir = x > a
      switch (p.estado) {
        case 'sube': return x == null || dir == null ? null : dir
        case 'baja': return x == null || dir == null ? null : !dir
        case 'positivo': return x == null ? null : x > 0
        case 'negativo': return x == null ? null : x < 0
        case 'plano': return x == null ? null : x === 0
        case 'sobreSenal': return x == null || s == null ? null : x > s
        case 'bajoSenal': return x == null || s == null ? null : x < s
        default: return null
      }
    })
  },
})

// Bandas de Bollinger (calcBollinger): el cierre frente a la banda inferior o la superior.
export const bollingerBanda = define({
  id: 'bollingerBanda', nombre: 'Cierre frente a una banda de Bollinger',
  parametros: [
    { clave: 'banda', etiqueta: 'Banda', tipo: 'opcion', defecto: 'inferior', opciones: ['inferior', 'superior'] },
    { clave: 'periodo', etiqueta: 'Velas de la media', tipo: 'entero', defecto: 20, min: 2, max: 1000, unidad: 'velas' },
    { clave: 'desviaciones', etiqueta: 'Desviaciones', tipo: 'numero', defecto: 2, min: 0.1, max: 10 },
    pLado('debajo'),
  ],
  frase: (p) => `el cierre está por ${pLadoTexto(p, 'encima', 'debajo')} de la banda ${p.banda} de Bollinger (${p.periodo}, ${fmtNum(p.desviaciones)})`,
  calentamiento: (p) => p.periodo,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), b = bollinger(velas, p.periodo, p.desviaciones), banda = p.banda === 'superior' ? b.superior : b.inferior
    return velas.map((_, t) => c[t] != null && banda[t] != null ? compara(c[t], banda[t], p.lado) : null)
  },
})

// ATR en % del cierre: ATR[t] / cierre[t] × 100 > umbral (o <).
export const atrPct = define({
  id: 'atrPct', nombre: 'ATR en % del precio',
  parametros: [
    { clave: 'periodo', etiqueta: 'Velas del ATR', tipo: 'entero', defecto: 14, min: 1, max: 200, unidad: 'velas' },
    { clave: 'umbral', etiqueta: 'Nivel', tipo: 'numero', defecto: 3, min: 0, max: 100, unidad: '%' },
    pLado(),
  ],
  frase: (p) => `el ATR de ${p.periodo} está por ${pLadoTexto(p, 'encima', 'debajo')} de un ${fmtNum(p.umbral)} % del cierre`,
  calentamiento: (p) => p.periodo,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), a = atr(velas, p.periodo)
    return velas.map((_, t) => c[t] != null && a[t] != null ? compara(a[t] * 100, c[t] * p.umbral, p.lado) : null)
  },
})

// §339 (Sergi, 07/12): volatilidad anualizada de los retornos diarios: r[t] = cierre[t] / cierre[t-1] − 1; la desviación estándar
// MUESTRAL (n − 1, como STDEV de Excel) de los N últimos retornos (hasta la vela t incluida) × √252 × 100, frente a un nivel en %.
// Con velas semanales, los retornos son semanales (se multiplica igual por √252: la cifra solo vale en diarias; la ficha lo dice).
export const volatilidadAnual = define({
  id: 'volatilidadAnual', nombre: 'Volatilidad anualizada',
  parametros: [
    { clave: 'periodo', etiqueta: 'Velas (retornos)', tipo: 'entero', defecto: 20, min: 2, max: 252, unidad: 'velas' },
    { clave: 'umbral', etiqueta: 'Nivel', tipo: 'numero', defecto: 30, min: 0, max: 500, unidad: '%' },
    pLado(),
  ],
  frase: (p) => `la volatilidad anualizada de ${p.periodo} velas está por ${pLadoTexto(p, 'encima', 'debajo')} de un ${fmtNum(p.umbral)} %`,
  calentamiento: (p) => p.periodo + 1,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), n = p.periodo, out = new Array(velas.length).fill(null)
    for (let t = n; t < velas.length; t++) {
      const r = []
      for (let k = t - n + 1; k <= t; k++) { if (c[k] == null || c[k - 1] == null || !(c[k - 1] > 0)) { r.length = 0; break } r.push(c[k] / c[k - 1] - 1) }
      if (r.length !== n) continue
      const m = r.reduce((a, x) => a + x, 0) / n, v = r.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)
      out[t] = compara(Math.sqrt(v) * Math.sqrt(252) * 100, p.umbral, p.lado)
    }
    return out
  },
})

// Volumen bajo: volumen[t] < k × la media del volumen de las n velas anteriores (la misma media que volumenAlto).
export const volumenBajo = define({
  id: 'volumenBajo', nombre: 'Volumen bajo',
  aviso: volumenAlto.aviso,
  parametros: [
    { clave: 'k', etiqueta: 'Veces la media', tipo: 'numero', defecto: 1, min: 0, max: 100, unidad: 'veces' },
    { clave: 'n', etiqueta: 'Velas de la media', tipo: 'entero', defecto: 20, min: 1, max: 500, unidad: 'velas' },
  ],
  frase: (p) => `el volumen no llega a ${fmtNum(p.k)} veces la media de las ${p.n} velas anteriores`,
  calentamiento: (p) => p.n + 1,
  serie: (velas, p) => {
    const v = precios(velas, 'volume')
    const mPrev = memo(velas, `volMediaPrevia|${p.n}`, () => {   // la misma cuenta (y la misma clave de caché) que volumenAlto
      const m = calcSMAEstricta(v, p.n)
      return velas.map((_, t) => t >= 1 ? m[t - 1] : null)
    })
    return velas.map((_, t) => v[t] != null && mPrev[t] != null ? v[t] < p.k * mPrev[t] : null)
  },
})

// Vela pequeña (§459): el recorrido (máximo − mínimo) de la vela t es como mucho 1/n del de la vela t−1. Sin recorrido antes, no.
export const velaPequena = define({
  id: 'velaPequena', nombre: 'Vela pequeña',
  parametros: [{ clave: 'n', etiqueta: 'Parte de la anterior', tipo: 'numero', defecto: 3, min: 1, max: 20, unidad: 'veces' }],
  frase: (p) => `el recorrido de la vela es como mucho 1/${fmtNum(p.n)} del de la anterior`,
  calentamiento: () => 2,
  serie: (velas, p) => {
    const h = precios(velas, 'high'), l = precios(velas, 'low')
    return velas.map((_, t) => {
      if (t < 1 || h[t] == null || l[t] == null || h[t - 1] == null || l[t - 1] == null) return null
      const antes = h[t - 1] - l[t - 1]
      return antes > 0 && (h[t] - l[t]) * p.n <= antes + 1e-9
    })
  },
})

// Nuevo mínimo de N velas: cierre[t] < el menor de los mínimos de t−N … t−1 (sin la vela t).
export const nuevoMinimo = define({
  id: 'nuevoMinimo', nombre: 'Nuevo mínimo de N velas',
  parametros: [pVelas('n', 'Velas anteriores', 20, 1000)],
  frase: (p) => `el cierre baja del mínimo de las ${p.n} velas anteriores`,
  calentamiento: (p) => p.n,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), mn = minimoPrevio(velas, p.n)
    return velas.map((_, t) => c[t] != null && mn[t] != null ? c[t] < mn[t] : null)
  },
})

// Cerca del máximo: el cierre a menos de pct % por debajo del mayor de los máximos de t−N+1 … t (contando la vela t).
export const cercaMaximo = define({
  id: 'cercaMaximo', nombre: 'Cierre cerca del máximo de N velas',
  parametros: [{ clave: 'pct', etiqueta: 'Distancia', tipo: 'numero', defecto: 5, min: 0.1, max: 100, unidad: '%' }, pVelas('n', 'Velas', 50, 1000)],
  frase: (p) => `el cierre está a menos de un ${fmtNum(p.pct)} % del máximo de las ${p.n} últimas velas`,
  calentamiento: (p) => p.n,
  serie: (velas, p) => {
    const c = precios(velas, 'close'), mx = maximoHasta(velas, p.n)
    return velas.map((_, t) => c[t] != null && mx[t] != null ? c[t] * 100 > mx[t] * (100 - p.pct) : null)
  },
})

// ── V9.1059: los swings confirmados (lib/condiciones/indicadores.js swings). En la vela t solo cuentan los swings confirmados
// hasta su cierre (la vela del swing + R). Parámetros comunes: velas a la izquierda (L) y a la derecha (R), de 1 a 20. ──
const pSwing = [pVelas('izquierda', 'Velas a la izquierda', 2, 20), pVelas('derecha', 'Velas a la derecha', 2, 20)]
const pCuantos = (que) => ({ clave: 'n', etiqueta: `${que} seguidos`, tipo: 'entero', defecto: 2, min: 2, max: 10 })
// Mínimos crecientes: los n últimos mínimos de swing confirmados, cada uno más alto que el anterior.
export const minimosCrecientes = define({
  id: 'minimosCrecientes', nombre: 'Mínimos crecientes',
  parametros: [pCuantos('Mínimos'), ...pSwing],
  frase: (p) => `los ${p.n} últimos mínimos de swing (${p.izquierda}/${p.derecha}) son cada uno más alto que el anterior`,
  calentamiento: (p) => (p.izquierda + p.derecha + 1) * p.n,
  serie: (velas, p) => swingsCrecientes(velas, 'min', p.izquierda, p.derecha, p.n),
})
// Máximos crecientes: lo mismo con los máximos de swing.
export const maximosCrecientes = define({
  id: 'maximosCrecientes', nombre: 'Máximos crecientes',
  parametros: [pCuantos('Máximos'), ...pSwing],
  frase: (p) => `los ${p.n} últimos máximos de swing (${p.izquierda}/${p.derecha}) son cada uno más alto que el anterior`,
  calentamiento: (p) => (p.izquierda + p.derecha + 1) * p.n,
  serie: (velas, p) => swingsCrecientes(velas, 'max', p.izquierda, p.derecha, p.n),
})
// El cierre supera el último máximo de swing confirmado: cierre[t] > ese máximo.
export const cierreSobreSwing = define({
  id: 'cierreSobreSwing', nombre: 'El cierre supera el último máximo de swing',
  parametros: [...pSwing],
  frase: (p) => `el cierre supera el último máximo de swing (${p.izquierda}/${p.derecha}) confirmado`,
  calentamiento: (p) => p.izquierda + p.derecha + 1,
  serie: (velas, p) => { const c = precios(velas, 'close'), u = ultimoSwing(velas, 'max', p.izquierda, p.derecha); return velas.map((_, t) => c[t] != null && u[t] != null ? c[t] > u[t] : null) },
})
// Falsa ruptura del mínimo (§460).
export const falsaRuptura = define({
  id: 'falsaRuptura', nombre: 'Falsa ruptura del mínimo',
  parametros: [{ clave: 'dias', etiqueta: 'El mínimo, de hace más de', tipo: 'entero', defecto: 3, min: 1, max: 250, unidad: 'velas' }, ...pSwing],
  frase: (p) => `baja del último mínimo de swing (${p.izquierda}/${p.derecha}), de hace más de ${p.dias} velas, y cierra por encima`,
  calentamiento: (p) => p.izquierda + p.derecha + p.dias + 1,
  serie: (velas, p) => falsaRupturaDe(velas, p.izquierda, p.derecha, p.dias),
})

// El cierre cae bajo el último mínimo de swing confirmado: cierre[t] < ese mínimo.
export const cierreBajoSwing = define({
  id: 'cierreBajoSwing', nombre: 'El cierre cae bajo el último mínimo de swing',
  parametros: [...pSwing],
  frase: (p) => `el cierre cae bajo el último mínimo de swing (${p.izquierda}/${p.derecha}) confirmado`,
  calentamiento: (p) => p.izquierda + p.derecha + 1,
  serie: (velas, p) => { const c = precios(velas, 'close'), u = ultimoSwing(velas, 'min', p.izquierda, p.derecha); return velas.map((_, t) => c[t] != null && u[t] != null ? c[t] < u[t] : null) },
})
// V9.1062: Estructura alcista: los n últimos mínimos de swing confirmados son crecientes y, desde que se confirmó el último, ningún
// cierre ha caído por debajo; tras una rotura, hasta que se confirmen otra vez n mínimos crecientes, no (indicadores.js).
export const estructuraAlcista = define({
  id: 'estructuraAlcista', nombre: 'Estructura alcista',
  parametros: [pCuantos('Mínimos'), ...pSwing],
  frase: (p) => `los ${p.n} últimos mínimos de swing (${p.izquierda}/${p.derecha}) son crecientes y ningún cierre ha caído por debajo del último`,
  calentamiento: (p) => (p.izquierda + p.derecha + 1) * p.n,
  serie: (velas, p) => estructuraAlcistaSwing(velas, p.izquierda, p.derecha, p.n),
})
export const CONDICIONES_SWING = Object.freeze(['minimosCrecientes', 'maximosCrecientes', 'cierreSobreSwing', 'cierreBajoSwing', 'estructuraAlcista'])

// ── V9.1064: el SuperTrend (lib/condiciones/indicadores.js supertrend): ATR de Wilder de N velas y multiplicador M, con la vela
// cerrada. Sin dato hasta que hay ATR. Calentamiento 4 × N: lo que tarda la media de Wilder del ATR en olvidar el principio. ──
const pSuper = [pVelas('periodo', 'Velas del ATR', 10, 200), { clave: 'k', etiqueta: 'Multiplicador', tipo: 'numero', defecto: 3, min: 0.1, max: 20, unidad: 'veces' }]
const tendenciaST = (velas, p) => supertrend(velas, p.periodo, p.k).tendencia
// El SuperTrend está alcista: la tendencia de la vela t es alcista.
export const supertrendAlcista = define({
  id: 'supertrendAlcista', nombre: 'El SuperTrend está alcista',
  parametros: pSuper,
  frase: (p) => `el SuperTrend (${p.periodo}, ${fmtNum(p.k)}) está alcista`,
  calentamiento: (p) => 4 * p.periodo,
  serie: (velas, p) => tendenciaST(velas, p).map(d => d == null ? null : d === 1),
})
// El SuperTrend cambia a alcista: alcista en t y bajista en t − 1 (solo en la vela del cambio).
export const supertrendCambiaAlcista = define({
  id: 'supertrendCambiaAlcista', nombre: 'El SuperTrend cambia a alcista',
  parametros: pSuper,
  frase: (p) => `el SuperTrend (${p.periodo}, ${fmtNum(p.k)}) cambia a alcista en esta vela`,
  calentamiento: (p) => 4 * p.periodo,
  serie: (velas, p) => { const d = tendenciaST(velas, p); return d.map((x, t) => x == null || t < 1 || d[t - 1] == null ? null : x === 1 && d[t - 1] === -1) },
})
// El SuperTrend cambia a bajista: bajista en t y alcista en t − 1.
export const supertrendCambiaBajista = define({
  id: 'supertrendCambiaBajista', nombre: 'El SuperTrend cambia a bajista',
  parametros: pSuper,
  frase: (p) => `el SuperTrend (${p.periodo}, ${fmtNum(p.k)}) cambia a bajista en esta vela`,
  calentamiento: (p) => 4 * p.periodo,
  serie: (velas, p) => { const d = tendenciaST(velas, p); return d.map((x, t) => x == null || t < 1 || d[t - 1] == null ? null : x === -1 && d[t - 1] === 1) },
})
export const CONDICIONES_SUPERTREND = Object.freeze(['supertrendAlcista', 'supertrendCambiaAlcista', 'supertrendCambiaBajista'])

// ── V9.1076: la línea de tendencia bajista sobre máximos de swing (lib/condiciones/indicadores.js lineaBajista). ──
// Se cumple en la primera vela cuyo CIERRE supera la línea vigente al cierre de esa vela; cada línea (su par de máximos), una vez.
// siSube: con el último máximo más alto que el anterior, «unir» lo une con el anterior más alto (el ancla de siempre) e «invalidar»
// deja sin línea. Sin línea (o ya usada), false; antes de poder haber un swing (L + R velas) o sin cierre, null.
export const pLineaBajista = [...pSwing, pVelas('velas', 'Buscar máximos en las últimas N velas', 120, 1000, 10),
  { clave: 'siSube', etiqueta: 'Si el último máximo sube', tipo: 'opcion', defecto: 'unir', opciones: ['unir', 'invalidar'], nombres: { unir: 'unir con el anterior más alto', invalidar: 'invalidar la línea' } }]
export const rompeLineaBajista = define({
  id: 'rompeLineaBajista', nombre: 'Rompe la línea de tendencia bajista',
  parametros: pLineaBajista,
  frase: (p) => `el cierre rompe la línea de tendencia bajista (swing ${p.izquierda}/${p.derecha}, máximos de las ${p.velas} últimas velas${p.siSube === 'invalidar' ? ', sin línea si el último máximo sube' : ''})`,
  calentamiento: (p) => p.velas,
  serie: (velas, p) => lineaBajista(velas, p.izquierda, p.derecha, p.velas, p.siSube === 'invalidar').senal,
})
export const CONDICIONES_LINEA = Object.freeze(['rompeLineaBajista'])

// §348: «Ruptura de base ajustada» (lib/condiciones/baseAjustada.js, con el ejemplo numérico). momento «rompe»: el día en que el
// máximo supera el techo de una base formada el día anterior (la primera vez en 10 velas); «formada»: la base está lista al cierre
// (la orden se pondría para mañana en su techo).
const D_BASE = BASE_DEFECTO
export const baseAjustada = define({
  id: 'baseAjustada', nombre: 'Ruptura de base ajustada',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'rompe hoy', formada: 'formada, sin romper' } },
    { clave: 'velasMin', etiqueta: 'Velas de la caja, como poco', tipo: 'entero', defecto: D_BASE.velasMin, min: 2, max: 200, unidad: 'velas' },
    { clave: 'velasMax', etiqueta: 'Velas de la caja, como mucho', tipo: 'entero', defecto: D_BASE.velasMax, min: 2, max: 200, unidad: 'velas' },
    { clave: 'ancho', etiqueta: 'Ancho de la caja, como mucho', tipo: 'numero', defecto: D_BASE.ancho, min: 0.1, max: 50, unidad: '%' },
    { clave: 'cerca', etiqueta: 'Techo a menos de este % del máximo de 52 semanas', tipo: 'numero', defecto: D_BASE.cerca, min: 0, max: 100, unidad: '%' },
    { clave: 'sma', etiqueta: 'Cierre sobre su SMA de', tipo: 'entero', defecto: D_BASE.sma, min: 1, max: 500, unidad: 'velas' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el suelo, como mucho', tipo: 'numero', defecto: D_BASE.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen de la ruptura, al menos (0 = no se mira)', tipo: 'numero', defecto: D_BASE.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => {
    const e = validaDeclarados(baseAjustada.parametros, p)
    if (!e.length && !(p.velasMin <= p.velasMax)) e.push('Las velas de la caja «como poco» no pueden ser más que «como mucho».')
    return e
  },
  frase: (p) => {
    const caja = `una caja de ${p.velasMin} a ${p.velasMax} velas de como mucho un ${fmtNum(p.ancho)} % de ancho, con el techo a menos de un ${fmtNum(p.cerca)} % de su máximo de 52 semanas, el cierre sobre su SMA de ${p.sma} y un riesgo hasta el suelo de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `ha formado ${caja} (aún sin romperla)`
      : `rompe por arriba ${caja}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''} (la primera vez en 10 velas)`
  },
  calentamiento: (p) => Math.max(VELAS_52_SEMANAS, Number(p.sma) || 0) + 1,
  serie: (velas, p) => p.momento === 'formada' ? serieBaseFormada(velas, p) : serieRupturaBase(velas, p),
})

// §349: «Taza con asa» y «Pivote episódico» (lib/condiciones/setups.js, con la regla entera y un ejemplo numérico de cada una).
const D_TAZA = TAZA_DEFECTO, D_PIV = PIVOTE_DEFECTO
export const tazaConAsa = define({
  id: 'tazaConAsa', nombre: 'Taza con asa',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'rompe el asa hoy', formada: 'formada, sin romper' } },
    { clave: 'profMin', etiqueta: 'Caída de la taza, como poco', tipo: 'numero', defecto: D_TAZA.profMin, min: 1, max: 90, unidad: '%' },
    { clave: 'profMax', etiqueta: 'Caída de la taza, como mucho', tipo: 'numero', defecto: D_TAZA.profMax, min: 1, max: 90, unidad: '%' },
    { clave: 'asaMin', etiqueta: 'Velas del asa, como poco', tipo: 'entero', defecto: D_TAZA.asaMin, min: 2, max: 100, unidad: 'velas' },
    { clave: 'asaMax', etiqueta: 'Velas del asa, como mucho', tipo: 'entero', defecto: D_TAZA.asaMax, min: 2, max: 100, unidad: 'velas' },
    { clave: 'anchoAsa', etiqueta: 'Ancho del asa, como mucho', tipo: 'numero', defecto: D_TAZA.anchoAsa, min: 0.1, max: 50, unidad: '%' },
    { clave: 'sma', etiqueta: 'Cierre sobre su SMA de', tipo: 'entero', defecto: D_TAZA.sma, min: 1, max: 500, unidad: 'velas' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el suelo del asa, como mucho', tipo: 'numero', defecto: D_TAZA.riesgo, min: 0.1, max: 50, unidad: '%' },
  ],
  valida: (p) => {
    const e = validaDeclarados(tazaConAsa.parametros, p)
    if (!e.length && !(p.asaMin <= p.asaMax)) e.push('Las velas del asa «como poco» no pueden ser más que «como mucho».')
    if (!e.length && !(p.profMin <= p.profMax)) e.push('La caída de la taza «como poco» no puede ser más que «como mucho».')
    return e
  },
  frase: (p) => {
    const t = `una taza con asa (cae entre un ${fmtNum(p.profMin)} y un ${fmtNum(p.profMax)} % y vuelve; asa de ${p.asaMin} a ${p.asaMax} velas de como mucho un ${fmtNum(p.anchoAsa)} % en la mitad alta; cierre sobre su SMA de ${p.sma}; riesgo hasta el suelo del asa de como mucho un ${fmtNum(p.riesgo)} %)`
    return p.momento === 'formada' ? `ha formado ${t}, aún sin romper el asa` : `rompe por arriba el asa de ${t}, la primera vez en 10 velas`
  },
  calentamiento: (p) => Math.max((Number(p.asaMax) || 20) + 170, Number(p.sma) || 0) + 1,   // 160 velas del borde + 5 del pico + el asa
  serie: (velas, p) => p.momento === 'formada' ? serieTazaFormada(velas, p) : serieRupturaTaza(velas, p),
})
export const pivoteEpisodico = define({
  id: 'pivoteEpisodico', nombre: 'Pivote episódico',
  aviso: 'En índices y en algunos ETF el volumen de Yahoo no es fiable: no uses esta condición ahí.',
  parametros: [
    { clave: 'hueco', etiqueta: 'Abre por encima del cierre de ayer, al menos', tipo: 'numero', defecto: D_PIV.hueco, min: 0, max: 100, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen, al menos', tipo: 'numero', defecto: D_PIV.volumen, min: 0, max: 100, unidad: 'veces' },
    { clave: 'cerca', etiqueta: 'Cierra a menos de este % del máximo de 52 semanas', tipo: 'numero', defecto: D_PIV.cerca, min: 0, max: 100, unidad: '%' },
  ],
  frase: (p) => `abre con un hueco de al menos un ${fmtNum(p.hueco)} %, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas, y cierra a menos de un ${fmtNum(p.cerca)} % de su máximo de 52 semanas`,
  calentamiento: () => VELAS_52_SEMANAS + 1,
  serie: (velas, p) => seriePivote(velas, p),
})

// §359: «Bandera alcista» (lib/condiciones/bandera.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día en que supera
// la línea de arriba de la bandera; «formada»: mientras la bandera está lista (la orden iría mañana en esa línea).
const D_BAND = BANDERA_DEFECTO
export const banderaAlcista = define({
  id: 'banderaAlcista', nombre: 'Bandera alcista',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'rompe hoy', formada: 'formada, sin romper' } },
    { clave: 'mastil', etiqueta: 'El mástil sube, al menos', tipo: 'numero', defecto: D_BAND.mastil, min: 1, max: 500, unidad: '%' },
    { clave: 'mastilVelas', etiqueta: 'En como mucho', tipo: 'entero', defecto: D_BAND.mastilVelas, min: 2, max: 200, unidad: 'velas' },
    { clave: 'banderaMin', etiqueta: 'Velas de la bandera, como poco', tipo: 'entero', defecto: D_BAND.banderaMin, min: 4, max: 100, unidad: 'velas' },
    { clave: 'banderaMax', etiqueta: 'Velas de la bandera, como mucho', tipo: 'entero', defecto: D_BAND.banderaMax, min: 4, max: 100, unidad: 'velas' },
    { clave: 'ema', etiqueta: 'Cierre sobre su EMA de', tipo: 'entero', defecto: D_BAND.ema, min: 1, max: 500, unidad: 'velas' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el mínimo de la bandera, como mucho', tipo: 'numero', defecto: D_BAND.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen de la ruptura, al menos (0 = no se mira)', tipo: 'numero', defecto: D_BAND.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => {
    const e = validaDeclarados(banderaAlcista.parametros, p)
    if (!e.length && !(p.banderaMin <= p.banderaMax)) e.push('Las velas de la bandera «como poco» no pueden ser más que «como mucho».')
    return e
  },
  frase: (p) => {
    const b = `una bandera alcista (mástil de al menos un ${fmtNum(p.mastil)} % en como mucho ${p.mastilVelas} velas; bandera de ${p.banderaMin} a ${p.banderaMax} velas en un canal plano o hacia abajo; cierre sobre su EMA de ${p.ema}; riesgo hasta el mínimo de la bandera de como mucho un ${fmtNum(p.riesgo)} %)`
    return p.momento === 'formada' ? `ha formado ${b}, aún sin romperla`
      : `rompe por arriba ${b}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}, la primera vez en 10 velas`
  },
  calentamiento: (p) => Math.max((Number(p.banderaMax) || 20) + (Number(p.mastilVelas) || 15) + 2, (Number(p.ema) || 50) * 3, 60) + 1,
  serie: (velas, p) => p.momento === 'formada' ? serieBanderaFormada(velas, p) : serieRupturaBandera(velas, p),
})

// §382: «Rompe el retroceso» (lib/condiciones/retroceso.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día en que
// salta la orden puesta en el máximo de la vela de la señal; «formada»: la señal está dada y la orden sigue viva (iría mañana).
const D_RET = RETROCESO_DEFECTO
export const rompeRetroceso = define({
  id: 'rompeRetroceso', nombre: 'Rompe el retroceso',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'rompe hoy (salta la orden)', formada: 'señal dada, orden puesta' } },
    { clave: 'retMin', etiqueta: 'El retroceso cae, al menos', tipo: 'numero', defecto: D_RET.retMin, min: 1, max: 90, unidad: '%' },
    { clave: 'retMax', etiqueta: 'El retroceso cae, como mucho', tipo: 'numero', defecto: D_RET.retMax, min: 1, max: 90, unidad: '%' },
    { clave: 'velasMin', etiqueta: 'Velas del techo al mínimo, como poco', tipo: 'entero', defecto: D_RET.velasMin, min: 1, max: 40, unidad: 'velas' },
    { clave: 'cerca', etiqueta: 'Techo a menos de este % del máximo de 52 semanas', tipo: 'numero', defecto: D_RET.cerca, min: 0, max: 100, unidad: '%' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el mínimo de la vela de la señal, como mucho', tipo: 'numero', defecto: D_RET.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen el día que salta, al menos (0 = no se mira)', tipo: 'numero', defecto: D_RET.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => {
    const e = validaDeclarados(rompeRetroceso.parametros, p)
    if (!e.length && !(p.retMin <= p.retMax)) e.push('La caída del retroceso «al menos» no puede ser más que «como mucho».')
    return e
  },
  frase: (p) => {
    const r = `un retroceso de una tendencia alcista (techo a menos de un ${fmtNum(p.cerca)} % de su máximo de 52 semanas, cae entre un ${fmtNum(p.retMin)} y un ${fmtNum(p.retMax)} % en al menos ${p.velasMin} velas) con una vela verde que cierra sobre la línea de sus máximos más bajos y sobre la EMA 50; riesgo hasta el mínimo de esa vela de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `da la señal de ${r}, con la orden en su máximo aún sin saltar`
      : `salta la orden en el máximo de la vela de la señal de ${r}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}`
  },
  calentamiento: () => 601,   // la EMA 200 (× 3) y las 52 semanas del techo
  serie: (velas, p) => p.momento === 'formada' ? serieRetrocesoFormada(velas, p) : serieRupturaRetroceso(velas, p),
})

// §404: «Triángulo o cuña alcista» (lib/condiciones/triangulo.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día en
// que salta la orden puesta en el máximo de la vela que cerró sobre la línea de arriba (y que baja con cada vela de máximo más bajo);
// «formada»: la señal está dada y la orden sigue viva (iría mañana, a su nivel de hoy).
const D_TRI = TRIANGULO_DEFECTO
export const trianguloAlcista = define({
  id: 'trianguloAlcista', nombre: 'Triángulo o cuña alcista',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'compra hoy (salta la orden)', formada: 'señal dada, orden puesta' } },
    { clave: 'tipo', etiqueta: 'Qué figura', tipo: 'opcion', defecto: D_TRI.tipo, opciones: Object.keys(TIPOS_TRIANGULO), nombres: TIPOS_TRIANGULO },
    { clave: 'velasMin', etiqueta: 'El techo, al menos estas velas antes', tipo: 'entero', defecto: D_TRI.velasMin, min: 5, max: 200, unidad: 'velas' },
    { clave: 'velasMax', etiqueta: 'El techo, como mucho estas velas antes', tipo: 'entero', defecto: D_TRI.velasMax, min: 5, max: 200, unidad: 'velas' },
    { clave: 'altoMin', etiqueta: 'Alto de la figura al principio, al menos', tipo: 'numero', defecto: D_TRI.altoMin, min: 0, max: 25, unidad: '%' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el stop, como mucho', tipo: 'numero', defecto: D_TRI.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen el día que salta, al menos (0 = no se mira)', tipo: 'numero', defecto: D_TRI.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => {
    const e = validaDeclarados(trianguloAlcista.parametros, p)
    if (!e.length && !(p.velasMin < p.velasMax)) e.push('Las velas «al menos» del techo tienen que ser menos que las de «como mucho».')
    return e
  },
  frase: (p) => {
    const que = p.tipo === 'todos' || !TIPOS_TRIANGULO[p.tipo] ? 'un triángulo o una cuña alcista' : `un ${TIPOS_TRIANGULO[p.tipo]}`.replace('un cuña', 'una cuña')
    const r = `${que} (techo de ${p.velasMin} a ${p.velasMax} velas antes, alto al principio de al menos un ${fmtNum(p.altoMin)} %) con una vela que cierra sobre la línea de arriba; orden en su máximo que baja con cada vela de máximo más bajo; riesgo hasta el último mínimo de la línea de abajo de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `da la señal de ${r}, con la orden aún sin saltar`
      : `salta la orden de ${r}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}`
  },
  calentamiento: (p) => 240 + (Number(p.velasMax) || D_TRI.velasMax),   // la EMA 50 (× 3), 20 velas de su subida y el techo
  serie: (velas, p) => p.momento === 'formada' ? serieTrianguloFormado(velas, p) : serieRupturaTriangulo(velas, p),
})

// §406: «Cambio de estructura alcista» (lib/condiciones/estructura.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día
// en que salta la orden puesta en el máximo de la vela que cerró sobre el último máximo más bajo (y que baja con cada vela de máximo más
// bajo); «formada»: la señal está dada y la orden sigue viva.
const D_EST = ESTRUCTURA_DEFECTO
export const cambioEstructura = define({
  id: 'cambioEstructura', nombre: 'Cambio de estructura alcista',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'compra hoy (salta la orden)', formada: 'señal dada, orden puesta' } },
    { clave: 'swing', etiqueta: 'Velas a cada lado de un swing', tipo: 'entero', defecto: D_EST.swing, min: 1, max: 20, unidad: 'velas' },
    { clave: 'caida', etiqueta: 'La bajada antes, al menos', tipo: 'numero', defecto: D_EST.caida, min: 0, max: 90, unidad: '%' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el mínimo más alto, como mucho', tipo: 'numero', defecto: D_EST.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen el día que salta, al menos (0 = no se mira)', tipo: 'numero', defecto: D_EST.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => validaDeclarados(cambioEstructura.parametros, p),
  frase: (p) => {
    const r = `un cambio de estructura alcista (swings de ${p.swing} velas: tras un máximo más bajo y un mínimo más bajo, con una bajada de al menos un ${fmtNum(p.caida)} %, hace un mínimo más alto y una vela cierra sobre el último máximo más bajo); orden en su máximo que baja con cada vela de máximo más bajo; riesgo hasta el mínimo más alto de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `da la señal de ${r}, con la orden aún sin saltar`
      : `salta la orden de ${r}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}`
  },
  calentamiento: () => 300,   // varios swings hacia atrás
  serie: (velas, p) => p.momento === 'formada' ? serieEstructuraFormada(velas, p) : serieRupturaEstructura(velas, p),
})

// §407: «Base plana larga» (lib/condiciones/baseplana.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día en que salta la
// orden puesta en el máximo de la vela que cerró sobre el techo de la base (y que baja con cada vela de máximo más bajo); «formada»: la
// señal está dada y la orden sigue viva.
const D_BP = BASE_PLANA_DEFECTO
export const basePlanaLarga = define({
  id: 'basePlanaLarga', nombre: 'Base plana larga',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'compra hoy (salta la orden)', formada: 'señal dada, orden puesta' } },
    { clave: 'velasMin', etiqueta: 'La base, al menos', tipo: 'entero', defecto: D_BP.velasMin, min: 12, max: 250, unidad: 'velas' },
    { clave: 'velasMax', etiqueta: 'La base, como mucho', tipo: 'entero', defecto: D_BP.velasMax, min: 12, max: 250, unidad: 'velas' },
    { clave: 'toques', etiqueta: 'Toques al techo, al menos', tipo: 'entero', defecto: D_BP.toques, min: 1, max: 20, unidad: 'toques' },
    { clave: 'hondoMin', etiqueta: 'Profundidad, al menos', tipo: 'numero', defecto: D_BP.hondoMin, min: 0, max: 90, unidad: '%' },
    { clave: 'hondoMax', etiqueta: 'Profundidad, como mucho', tipo: 'numero', defecto: D_BP.hondoMax, min: 0.1, max: 90, unidad: '%' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el stop, como mucho', tipo: 'numero', defecto: D_BP.riesgo, min: 0.1, max: 50, unidad: '%' },
    { clave: 'volumen', etiqueta: 'Volumen el día que salta, al menos (0 = no se mira)', tipo: 'numero', defecto: D_BP.volumen, min: 0, max: 50, unidad: 'veces' },
  ],
  valida: (p) => { const e = validaDeclarados(basePlanaLarga.parametros, p)
    if (!e.length && Number(p.velasMax) < Number(p.velasMin)) e.push('La base «como mucho» no puede tener menos velas que «al menos».')
    if (!e.length && Number(p.hondoMax) < Number(p.hondoMin)) e.push('La profundidad «como mucho» no puede ser menor que «al menos».')
    return e },
  frase: (p) => {
    const r = `una base plana larga (de ${p.velasMin} a ${p.velasMax} velas cerca de sus máximos, con al menos ${p.toques} toques a menos de un 3 % del techo y de un ${fmtNum(p.hondoMin)} a un ${fmtNum(p.hondoMax)} % de hondo, y una vela que cierra sobre el techo y sobre su EMA 50); orden en su máximo que baja con cada vela de máximo más bajo; riesgo hasta el mínimo de las 10 últimas velas de la base de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `da la señal de ${r}, con la orden aún sin saltar`
      : `salta la orden de ${r}${Number(p.volumen) > 0 ? `, con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}`
  },
  calentamiento: (p) => Math.max(400, Number(p.velasMax || 0) + 300),   // 120 velas antes de la base + la base + el máximo de 52 semanas
  serie: (velas, p) => p.momento === 'formada' ? serieBasePlanaFormada(velas, p) : serieRupturaBasePlana(velas, p),
})

// §409: «VCP» (lib/condiciones/vcp.js, con la regla entera y un ejemplo numérico). momento «rompe»: el día en que salta la orden puesta en
// el máximo de la vela que cerró sobre el pivote con volumen (y que baja con cada vela de máximo más bajo); «formada»: la señal está dada
// y la orden sigue viva.
const D_VCP = VCP_DEFECTO
export const vcp = define({
  id: 'vcp', nombre: 'VCP (contracciones de volatilidad)',
  parametros: [
    { clave: 'momento', etiqueta: 'Cuándo', tipo: 'opcion', defecto: 'rompe', opciones: ['rompe', 'formada'], nombres: { rompe: 'compra hoy (salta la orden)', formada: 'señal dada, orden puesta' } },
    { clave: 'contracciones', etiqueta: 'Contracciones, al menos', tipo: 'entero', defecto: D_VCP.contracciones, min: 1, max: 6, unidad: 'contracciones' },
    { clave: 'volumen', etiqueta: 'Volumen el día de la señal, al menos (0 = no se mira)', tipo: 'numero', defecto: D_VCP.volumen, min: 0, max: 50, unidad: 'veces' },
    { clave: 'riesgo', etiqueta: 'Riesgo hasta el stop, como mucho', tipo: 'numero', defecto: D_VCP.riesgo, min: 0.1, max: 50, unidad: '%' },
  ],
  frase: (p) => {
    const r = `un VCP (tras subir al menos un 30 % y sobre su media de 200 subiendo, al menos ${p.contracciones} ${Number(p.contracciones) === 1 ? 'contracción' : 'contracciones'} cada una más o menos la mitad de la anterior, la última de un 8 % como mucho, y una vela que cierra sobre el pivote y sobre su EMA 50${Number(p.volumen) > 0 ? ` con un volumen de al menos ${fmtNum(p.volumen)} veces su media de 50 velas` : ''}); orden en su máximo que baja con cada vela de máximo más bajo; riesgo hasta el mínimo de la última contracción de como mucho un ${fmtNum(p.riesgo)} %`
    return p.momento === 'formada' ? `da la señal de ${r}, con la orden aún sin saltar` : `salta la orden de ${r}`
  },
  calentamiento: () => 520,   // la SMA 200 de hace 20 velas + 120 velas antes de la base + la base + el máximo de 52 semanas
  serie: (velas, p) => p.momento === 'formada' ? serieVcpFormada(velas, p) : serieRupturaVcp(velas, p),
})

export const CONDICIONES_NIVEL = Object.freeze({ precioVsMedia, mediaVsMedia, rsiNivel, rsiMedia: rsiMediaCond, rsiCercaMedia, nuevoMaximo, volumenAlto, caidaDesdeMaximo,
  mediaPendiente, distanciaMedia, cambioPrecio, rocNivel, macdSenal, macdCero, macdHistograma, macdPendiente, impulse, bollingerBanda, atrPct, volumenBajo, nuevoMinimo, cercaMaximo,
  minimosCrecientes, maximosCrecientes, cierreSobreSwing, cierreBajoSwing, estructuraAlcista, supertrendAlcista, supertrendCambiaAlcista, supertrendCambiaBajista, rompeLineaBajista,
  caidaDesdeMaximoHistorico, primeraVelaPeriodo, enMaximoHistorico, volatilidadAnual, baseAjustada, tazaConAsa, pivoteEpisodico, banderaAlcista, rompeRetroceso, trianguloAlcista, cambioEstructura, basePlanaLarga, vcp, siempre, velaPequena, falsaRuptura, alAzar })   // §192, §280, §339, §348, §349, §359, §382, §404, §406, §407, §409

// ── Condiciones de UNIVERSO (comparan el valor con los demás el mismo día) ──
// Fuerza relativa por percentil (§3.1, lib/fuerzaRelativa.js): el percentil de la rentabilidad ponderada de 12 meses del
// valor entre los miembros del Nasdaq-100 de ese día, con datos hasta el cierre de t. No sale de las velas del valor: lo
// calcula quien tiene el universo (el servidor) y lo deja en cada vela, en el campo rsPercentil (0–100 o null). La
// condición lee ese campo; sin él, sin dato.
export const fuerzaRelativaPercentil = define({
  id: 'fuerzaRelativaPercentil', nombre: 'Fuerza relativa (percentil en el Nasdaq-100)', campo: 'rsPercentil',
  parametros: [
    { clave: 'umbral', etiqueta: 'Percentil', tipo: 'numero', defecto: 80, min: 0, max: 100, unidad: 'percentil' },
    pLado(),
  ],
  frase: (p) => `la fuerza relativa (percentil en el Nasdaq-100) está por ${p.lado === 'debajo' ? 'debajo' : 'encima'} de ${fmtNum(p.umbral)}`,
  calentamiento: () => 253,
  serie: (velas, p) => velas.map(v => typeof v?.rsPercentil === 'number' && Number.isFinite(v.rsPercentil) ? compara(v.rsPercentil, p.umbral, p.lado) : null),
})
export const CONDICIONES_UNIVERSO = Object.freeze({ fuerzaRelativaPercentil })

// ── Filtros del backtest (FiltrosPanel, lib/filtros.js): la variante HEREDADA, CÁLCULO 1 (decisiones 1, 2 y 4) ──
// Los filtros del backtest evalúan estas comparaciones sobre series que lib/filtros.js ya ha alineado con la rejilla del
// activo (relleno hacia delante y EMA sobre esa rejilla; en semanal, la última semana cerrada). Conservan lo de siempre:
// sin dato, DEJAN PASAR (fail-open), y el precio frente a la media con «≥». Lo nuevo del catálogo (sin dato = no entra;
// «>») no se aplica aquí: cambiaría la batería. Movido tal cual desde las pruebas de cada filtro en V9.1009.
export const FILTROS_CALCULO_1 = Object.freeze({
  // indiceEma: cierre ≥ EMA
  precioVsMedia: (c, e) => c == null || e == null ? true : c >= e,
  // cruceEma: EMA rápida > EMA lenta (un estado, aunque se llame «cruce»)
  mediaVsMedia: (er, el) => er == null || el == null ? true : er > el,
  // macd: línea > señal
  macdVsSenal: (l, s) => l == null || s == null ? true : l > s,
  // rsi: banda inclusiva min ≤ RSI ≤ max (min > max no deja pasar nada)
  rsiRango: (v, lo, hi) => v == null ? true : (v >= lo && v <= hi),
})

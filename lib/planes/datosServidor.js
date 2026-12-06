// lib/planes/datosServidor.js — los datos de un plan, leídos de la caché de Supabase (solo en el servidor): QQQ, SPY y el ETF
// del plan (QLD / TQQQ de la caché, o el sintético ×2 / ×3 sobre el QQQ de rentabilidad total, como CARTERA_3) desde 3 años
// antes de d0 hasta 5 días después de d1, con los dividendos de lib/dividendosCartera.json; y las velas de la referencia de
// cada pieza de cartera que la tenga. Lo usan pages/api/plan.js y pages/api/planes-lote.js.
// Con una pieza «estrategia» (docs/builder.md §47), además, en datos.velas las velas DIARIAS tal cual (sin dividendos, como el paso
// 1) del valor de la estrategia, del dinero ocioso (salvo liquidez; con QQQ o SPY de ocioso, el plan usa los suyos, de rentabilidad
// total) y de los índices de su regla, desde 6 años antes de d0 (el calentamiento de la regla). Sin esa pieza, nada cambia.
import { alineaDatos, alineaVelasReferencia, preciosTotales } from '../laboratorioCartera'
import { construyeSintetico } from '../etfSintetico'
import { simbolosDe } from './estrategia'
import { simbolosPesos, simbolosAcciones, simbolosFilas, simbolosEstrategiasEscalones } from './pesos'
import { simbolosFilasOcioso } from './ociosoRegla'
import { planParaMotor } from './cartera'   // §326
const ANIOS_REGLAS = 60
import SINTETICOS from '../etfSinteticos.json'
import DIVIDENDOS from '../dividendosCartera.json'

const masDias = (f, d) => new Date(Date.parse(f + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10)
const masAnios = (f, a) => `${Number(f.slice(0, 4)) + a}${f.slice(4)}`
const velasDe = (j) => (j?.fecha || []).map((date, i) => ({ date, open: j.open[i], high: j.high[i], low: j.low[i], close: j.close[i], volume: j.volumen[i] }))

// §146: las velas DIARIAS tal cual de unos símbolos entre desde (una semana antes) y hasta, de la caché, de 10 en 10: las de los valores
// de una lista calculada con velas semanales (lib/planes/estrategia.js listaEnSuDia). Devuelve { velas: { símbolo: velas } } o { error }.
export async function cargaDiarias(simbolos, { desde, hasta, supaUrl, headers, f = fetch }) {
  const velas = {}, falta = []
  for (let k = 0; k < simbolos.length; k += 10) {
    const tanda = simbolos.slice(k, k + 10)
    const rs = await Promise.all(tanda.map(async sym => {
      const r = await f(`${supaUrl}/rest/v1/rpc/leer_velas?p_simbolo=${encodeURIComponent(sym)}&p_desde=${masDias(desde, -7)}&p_hasta=${hasta}`, { headers })
      if (!r.ok) throw new Error(`Supabase respondió ${r.status} a leer_velas (${sym})`)
      return velasDe(await r.json())
    }))
    tanda.forEach((sym, i) => { if (rs[i].length) velas[sym] = rs[i]; else falta.push(sym) })
  }
  return falta.length ? { error: `Faltan velas diarias en la caché: ${falta.join(', ')}.` } : { velas }
}

// Devuelve { datos } o { error } (faltan velas). supaUrl y headers: los de la petición (el JWT del usuario).
export async function cargaDatosPlan(plan0, { d0, d1, supaUrl, headers, f = fetch }) {
  const plan = planParaMotor(plan0) || plan0   // §326
  const lee = async (sym, anios = 3) => {
    const r = await f(`${supaUrl}/rest/v1/rpc/leer_velas?p_simbolo=${encodeURIComponent(sym)}&p_desde=${masAnios(d0, -anios)}&p_hasta=${masDias(d1, 5)}`, { headers })
    if (!r.ok) throw new Error(`Supabase respondió ${r.status} a leer_velas (${sym})`)
    return velasDe(await r.json())
  }
  const sint = ['x2', 'x3'].includes(plan.etf), conEtf = !!plan.etf
  const [qqq, spy, etfV] = await Promise.all([lee('QQQ'), lee('SPY'), conEtf && !sint ? lee(plan.etf) : Promise.resolve([])])
  const faltan = [['QQQ', qqq], ['SPY', spy], ...(conEtf && !sint ? [[plan.etf, etfV]] : [])].filter(([, v]) => !v.length).map(([s]) => s)
  if (faltan.length) return { error: `Faltan velas en la caché: ${faltan.join(', ')}.` }
  const k = plan.etf === 'x3' ? 3 : 2
  const etf = sint ? construyeSintetico(preciosTotales(qqq, DIVIDENDOS.simbolos.QQQ), { k, comision: SINTETICOS.comision[k], ajuste: SINTETICOS.ajuste[k] }) : etfV
  const datos = alineaDatos({ qqq, etf: { simbolo: sint ? 'SINTETICO' : (plan.etf || 'QQQ'), velas: conEtf ? etf : qqq }, spy }, sint ? { ...DIVIDENDOS.simbolos, SINTETICO: [] } : DIVIDENDOS.simbolos)
  if (!conEtf) datos.etf = datos.etf.map(() => null)
  const refs = [...new Set(plan.piezas.filter(p => p.tipo === 'cartera' && p.regla?.referencia).map(p => p.regla.referencia))]
  if (refs.length) {
    const vr = await Promise.all(refs.map(lee)), falta = refs.filter((_, i) => !vr[i].length)
    if (falta.length) return { error: `Faltan velas en la caché: ${falta.join(', ')}.` }
    datos.velasRef = Object.fromEntries(refs.map((s, i) => [s, alineaVelasReferencia(datos.fechas, vr[i])]))
  }
  // §193: y los de un bloque «Con pesos» (salvo QQQ y SPY, que son los del plan).
  const deEstrategia = [...new Set([...plan.piezas.filter(p => p.tipo === 'estrategia').flatMap(simbolosDe), ...plan.piezas.filter(p => p.tipo === 'pesos').flatMap(p => [...simbolosPesos(p), ...simbolosAcciones(p)]).filter(s => s !== 'QQQ' && s !== 'SPY'),
    ...plan.piezas.filter(p => p.tipo === 'pesos').flatMap(simbolosFilas), ...plan.piezas.filter(p => p.tipo === 'pesos').flatMap(simbolosEstrategiasEscalones)])]   // §309: y los de las estrategias de los escalones   // §194: y los que miran sus reglas (QQQ y SPY incluidos: sus velas tal cual)
  if (deEstrategia.length) {
    // §145: con velas semanales, el calentamiento de la regla son semanas: cinco veces más historia diaria.
    const aniosE = plan.piezas.some(p => p.tipo === 'estrategia' && (p.velas === 'semanales' || (p.filtros?.filas || []).some(f => f?.velas === 'semanal'))) ? 30 : 6   // §150: también con una fila de filtro semanal
    const deFilas = new Set([...plan.piezas.filter(p => p.tipo === 'pesos').flatMap(simbolosFilas), ...plan.piezas.filter(p => p.tipo === 'estrategia').flatMap(simbolosFilasOcioso)])   // §203: y los de la regla del ocioso   // §194: toda su historia (caída desde el máximo histórico)
    const ve = await Promise.all(deEstrategia.map(s => lee(s, deFilas.has(s) ? Math.max(aniosE, ANIOS_REGLAS) : aniosE))), falta = deEstrategia.filter((_, i) => !ve[i].length)
    if (falta.length) return { error: `Faltan velas en la caché: ${falta.join(', ')}.` }
    datos.velas = Object.fromEntries(deEstrategia.map((s, i) => [s, ve[i]]))
  }
  return { datos }
}

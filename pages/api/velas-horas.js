// pages/api/velas-horas.js — las velas de 15 MINUTOS, 1 HORA y 4 HORAS de un valor para el gráfico (docs/builder.md §412).
//
// De dónde salen: lo guardado (precios_intradia, leer_velas_intradia) más lo último de Yahoo (desde un día antes de la última vela
// guardada, o todo lo que deja si no hay nada), con la vela EN CURSO si la sesión sigue abierta. Lo cerrado que faltaba se guarda
// (guardar_velas_intradia, con la sesión del usuario), como hace /api/velas con las diarias: así un valor que no está en la
// Watchlist también empieza a tener historia. Las de 4 horas se juntan de las de 1 hora (juntar4h). Si la base falla, sigue solo
// con Yahoo; si Yahoo falla, solo con lo guardado.
//
// GET ?simbolo=X&intervalo=15m|1h|4h, con sesión (x-supa-jwt). Responde { velas, intervalo, zona, origen }:
//   velas   [{ t (segundos UTC del inicio), open, high, low, close, volume, enCurso? }] ordenadas y sin repetidas;
//   zona    la zona horaria de su bolsa (America/New_York…); origen 'cache+yahoo' | 'cache' | 'yahoo'.
import { exigeAuth } from '../../lib/verificaJwt'
import { periodoPeticion, velasGraficoDeYahoo, velasDeCache, juntaVelas, juntar4h, filasDeYahoo } from '../../lib/velasHoras'

const ESPERA_MS = 4000

async function supabase(ruta, jwt, cuerpo = null) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('sin configuración de Supabase')
  const r = await fetch(`${url}/rest/v1/${ruta}`, { method: cuerpo ? 'POST' : 'GET', signal: AbortSignal.timeout(cuerpo ? 15000 : ESPERA_MS),
    headers: { apikey: key, Authorization: `Bearer ${jwt}`, Accept: 'application/json', ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) })
  const txt = await r.text()
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${txt.slice(0, 160)}`)
  return txt ? JSON.parse(txt) : null
}

async function yahoo(simbolo, consulta) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?${consulta}`,
    { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw Object.assign(new Error(`Yahoo HTTP ${r.status}`), { status: r.status })
  const res = (await r.json())?.chart?.result?.[0]
  if (!res) throw new Error('Yahoo no da velas')
  return res
}

// Las velas de un intervalo guardable (15m o 1h): lo guardado + lo último de Yahoo; guarda lo cerrado nuevo.
export async function velasIntervalo(simbolo, iv, jwt, ahoraSeg = Math.floor(Date.now() / 1000)) {
  let guardadas = [], estado = null, conBase = false
  if (jwt) {
    try {
      const j = await supabase(`rpc/leer_velas_intradia?p_simbolo=${encodeURIComponent(simbolo)}&p_intervalo=${iv}`, jwt)
      guardadas = velasDeCache(j)
      if (guardadas.length) estado = { ultima: new Date(guardadas[guardadas.length - 1].t * 1000).toISOString() }
      conBase = true
    } catch (e) { console.log(`[velas-horas] ${simbolo} ${iv}: la base no responde (${e.message}); solo Yahoo`) }
  }
  let res = null
  try {
    const periodo = periodoPeticion(iv, estado, ahoraSeg)
    try { res = await yahoo(simbolo, `interval=${iv}&${periodo}`) }
    catch (e) {   // una salida a bolsa reciente no tiene todo el «range»: por fechas
      if (e.status !== 422 || !periodo.startsWith('range=')) throw e
      res = await yahoo(simbolo, `interval=${iv}&period1=${ahoraSeg - (iv === '15m' ? 59 : 729) * 86400}&period2=${ahoraSeg}`)
    }
  } catch (e) {
    if (!guardadas.length) throw e
    console.log(`[velas-horas] ${simbolo} ${iv}: Yahoo falla (${e.message}); solo lo guardado`)
  }
  const nuevas = res ? velasGraficoDeYahoo(res, iv, ahoraSeg) : []
  if (res && conBase && jwt) {
    const ult = guardadas.length ? guardadas[guardadas.length - 1].t : -Infinity
    const filas = filasDeYahoo(res, iv, ahoraSeg).filter(f => Date.parse(f.ts) / 1000 > ult)
    if (filas.length) {
      try { await supabase('rpc/guardar_velas_intradia', jwt, { p_simbolo: simbolo, p_intervalo: iv, p_filas: filas }) }
      catch (e) { console.log(`[velas-horas] ${simbolo} ${iv}: no se pudo guardar (${e.message})`) }
    }
  }
  return { velas: juntaVelas(guardadas, nuevas), zona: res?.meta?.exchangeTimezoneName || null,
    origen: guardadas.length && res ? 'cache+yahoo' : guardadas.length ? 'cache' : 'yahoo' }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const auth = await exigeAuth('velas-horas', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const simbolo = typeof req.query?.simbolo === 'string' ? req.query.simbolo.trim().toUpperCase() : ''
  const intervalo = String(req.query?.intervalo || '')
  if (!simbolo || simbolo.length > 30) return res.status(400).json({ error: 'simbolo requerido' })
  if (!['15m', '1h', '4h'].includes(intervalo)) return res.status(400).json({ error: 'intervalo: 15m, 1h o 4h' })
  try {
    const r = await velasIntervalo(simbolo, intervalo === '4h' ? '1h' : intervalo, req.headers['x-supa-jwt'] || null)
    let velas = r.velas
    if (intervalo === '4h') {
      // La zona de su bolsa; sin ella (cripto), tramos en UTC. Para saberlo basta con que Yahoo haya respondido.
      velas = juntar4h(velas, r.zona && r.zona !== 'UTC' ? r.zona : null)
    }
    if (!velas.length) return res.status(404).json({ error: `Sin velas de ${intervalo} para ${simbolo}` })
    return res.status(200).json({ velas, intervalo, zona: r.zona, origen: r.origen })
  } catch (e) {
    return res.status(502).json({ error: `No se pudieron leer las velas de ${simbolo}: ${e.message}` })
  }
}

// pages/api/replay-vista.js — la lista de cada LUNES de una vista del screener, para el Replay con varios valores (docs/builder.md §270).
//
// POST { vista: { filtros, sectoresFuera, universo }, desde: 'aaaa-mm-dd' }, con sesión (x-supa-jwt). Lee con el JWT del usuario las
// fotos semanales (public.screener_fotos, sql/screener_fotos.sql) desde el lunes que vale `desde` hasta la última, y las fichas de las
// empresas (sector, en_sp500, en_ndx, en_listas: las de HOY), y evalúa la vista en cada foto (evaluaFoto de lib/screener/enFecha.js).
// §278: con alReves = id de un filtro encendido, la lista de cada lunes con ese filtro al revés (evaluaFoto).
// Responde { semanas: [[lunes, [símbolos]], …], noSeAplican: [ids], seAplicaDesde: { id: lunes }, primera, ultima } o { error }.
//   noSeAplican = los filtros encendidos que faltan en ALGUNA foto del tramo (el PEG esperado antes de junio de 2024);
//   seAplicaDesde[id] = el lunes desde el que sí se aplica hasta el final (sin él: no se aplica en ninguna semana del final).
import { exigeAuth } from '../../lib/verificaJwt'
import { evaluaFoto, miembrosDelDia } from '../../lib/screener/enFecha'
import { normalizaVista } from '../../lib/screener/vista'

export const config = { maxDuration: 60 }
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const PAGINA = 100
export const SOLO_LISTAS = 'Esta vista solo mira «Tus listas», que en el pasado no cuentan porque las hiciste sabiendo cuáles subieron. Marca también «S&P 500» o «Nasdaq-100» en el screener.'

export function erroresPeticion(b) {
  const e = []
  if (!b || typeof b !== 'object') return ['falta el cuerpo']
  if (!b.vista || typeof b.vista !== 'object' || typeof b.vista.filtros !== 'object') e.push('falta la vista')
  if (!FECHA.test(String(b.desde || ''))) e.push('fecha de inicio no válida')
  if (b.alReves != null && (typeof b.alReves !== 'string' || !b.vista?.filtros?.[b.alReves]?.on)) e.push('el filtro «al revés» no está encendido en la vista')
  return e
}

// El lunes de la semana de `f` (o el mismo día si es lunes).
export function lunesDe(f) {
  const d = new Date(Date.parse(f + 'T00:00:00Z'))
  const dia = (d.getUTCDay() + 6) % 7   // lunes = 0
  return new Date(d.getTime() - dia * 86400000).toISOString().slice(0, 10)
}

// Junta lo que dice evaluaFoto de cada semana: ids que faltan alguna vez y, de cada uno, desde cuándo se aplica sin cortes.
export function resumenNoSeAplican(porSemana) {
  const ids = [...new Set(porSemana.flatMap(s => s.noSeAplican))]
  const seAplicaDesde = {}
  for (const id of ids) {
    let desde = null
    for (let i = porSemana.length - 1; i >= 0 && !porSemana[i].noSeAplican.includes(id); i--) desde = porSemana[i].fecha
    if (desde) seAplicaDesde[id] = desde
  }
  return { noSeAplican: ids, seAplicaDesde }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const auth = await exigeAuth('replay-vista', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const errs = erroresPeticion(req.body)
  if (errs.length) return res.status(400).json({ error: errs.join('; ') })
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const headers = { apikey: key, Authorization: `Bearer ${req.headers['x-supa-jwt']}` }
  const lee = async (ruta) => { const r = await fetch(`${url}/rest/v1/${ruta}`, { headers }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() }
  try {
    const fichasL = await lee('screener_empresas?select=simbolo,sector,en_sp500,en_ndx,en_listas&limit=5000')
    const fichas = Object.fromEntries(fichasL.map(f => [f.simbolo, f]))
    // §464: quién estaba en cada índice en cada fecha (por páginas: la base da 1.000 filas como mucho).
    const tramos = []
    for (let off = 0; ; off += 1000) { const p = await lee(`universo_miembros?indice=in.(NDX,SP500)&select=indice,simbolo_yahoo,desde,hasta,excluido_motivo&order=id&limit=1000&offset=${off}`); tramos.push(...p); if (p.length < 1000) break }
    if (!tramos.some(t => t.indice === 'SP500')) return res.status(200).json({ error: 'Faltan los miembros del S&P 500 (node scripts/universoSp500.js --guardar).', semanas: [], noSeAplican: [], primera: null, ultima: null })
    const primera = (await lee('screener_fotos?select=fecha&order=fecha.asc&limit=1'))[0]?.fecha || null
    const ultima = (await lee('screener_fotos?select=fecha&order=fecha.desc&limit=1'))[0]?.fecha || null
    if (!primera) return res.status(200).json({ error: 'Aún no hay fotos del screener (node scripts/fotosScreener.js).', semanas: [], noSeAplican: [], primera, ultima })
    const desde = lunesDe(req.body.desde)
    if (desde < primera) return res.status(200).json({ error: `Las fotos del screener empiezan el lunes ${primera.split('-').reverse().join('/')}: empieza ese día o después.`, semanas: [], noSeAplican: [], primera, ultima })
    // La vista completada como la pantalla del screener (las vistas viejas guardan menos campos).
    const vista = normalizaVista(req.body.vista)
    // §465: en el pasado, «Tus listas» no cuentan (evaluaFoto): una vista que solo las mire a ellas se queda sin empresas.
    if (!vista.universo.sp500 && !vista.universo.ndx) return res.status(200).json({ error: SOLO_LISTAS, semanas: [], noSeAplican: [], primera, ultima })
    const semanas = []
    const porSemana = []
    for (let off = 0; ; off += PAGINA) {
      const filas = await lee(`screener_fotos?select=fecha,campos,datos&fecha=gte.${desde}&order=fecha.asc&limit=${PAGINA}&offset=${off}`)
      for (const f of filas) { const r = evaluaFoto(f, fichas, vista, { alReves: req.body.alReves || null, miembros: miembrosDelDia(tramos, f.fecha) }); semanas.push([f.fecha, r.pasan]); porSemana.push({ fecha: f.fecha, noSeAplican: r.noSeAplican }) }
      if (filas.length < PAGINA) break
    }
    return res.status(200).json({ semanas, ...resumenNoSeAplican(porSemana), primera, ultima })
  } catch (e) {
    return res.status(500).json({ error: `No se pudieron leer las fotos del screener (${e.message}).` })
  }
}

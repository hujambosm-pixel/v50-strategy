// pages/api/vela-viva.js — lo último de un valor para poner al día la VELA EN CURSO del gráfico grande cada minuto
// (docs/builder.md §415). Ligera: una sola consulta corta a Yahoo, no lee ni guarda nada en la base.
//
// GET ?simbolo=X&intervalo=15m|1h|4h|diario|semanal|mensual, con sesión (x-supa-jwt). Responde { abierta, velas, zona }:
//   abierta  true si la sesión regular de su bolsa está abierta ahora (con ella cerrada, el gráfico deja de preguntar tan a menudo);
//   velas    15m / 1h: las de hoy, [{ t (segundos UTC), open, high, low, close, volume, enCurso? }]; 4h: las de 1 hora de hoy (el
//            navegador las junta con juntar4h); diario / semanal / mensual: las DIARIAS de los últimos 3 meses
//            [{ date 'AAAA-MM-DD', open, high, low, close, volume }] (el navegador hace con ellas la semana o el mes en curso);
//   zona     la zona horaria de su bolsa (para juntar las de 4 horas).
import { exigeAuth } from '../../lib/verificaJwt'
import { descargaYahoo } from './datos'
import { velasGraficoDeYahoo } from '../../lib/velasHoras'
import { periodoRegular } from '../../lib/sesion'

const INTERVALOS = ['15m', '1h', '4h', 'diario', 'semanal', 'mensual']
const abiertaAhora = (meta, ahora) => { const p = periodoRegular(meta); return !!p && ahora >= p.inicio && ahora < p.fin }

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const auth = await exigeAuth('vela-viva', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const simbolo = typeof req.query?.simbolo === 'string' ? req.query.simbolo.trim() : ''
  const intervalo = String(req.query?.intervalo || '')
  if (!simbolo || simbolo.length > 30) return res.status(400).json({ error: 'simbolo requerido' })
  if (!INTERVALOS.includes(intervalo)) return res.status(400).json({ error: 'intervalo no válido' })
  const ahora = Math.floor(Date.now() / 1000)
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (intervalo === '15m' || intervalo === '1h' || intervalo === '4h') {
      const iv = intervalo === '15m' ? '15m' : '1h'
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?interval=${iv}&range=1d`,
        { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
      if (!r.ok) return res.status(502).json({ error: `Yahoo HTTP ${r.status}` })
      const yr = (await r.json())?.chart?.result?.[0]
      if (!yr) return res.status(404).json({ error: 'Yahoo no da velas' })
      return res.status(200).json({ abierta: abiertaAhora(yr.meta, ahora), velas: velasGraficoDeYahoo(yr, iv, ahora), zona: yr.meta?.exchangeTimezoneName || null })
    }
    const d = await descargaYahoo(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?interval=1d&range=3mo`)
    if (!d?.rawData?.length) return res.status(404).json({ error: `Sin datos para ${simbolo}` })
    return res.status(200).json({ abierta: abiertaAhora(d.metaSesion, ahora), velas: d.rawData, zona: d.metaSesion?.exchangeTimezoneName || null })
  } catch (e) {
    return res.status(502).json({ error: String(e?.message || e) })
  }
}

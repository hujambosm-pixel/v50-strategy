// pages/api/alertas-estado.js — §363: la última pasada del comprobador de alertas (lib/alertas/comprobadorEstado.js), leída del registro
// que escribe en Documentos\TradingSimulator_alertas\_registro.txt. La app corre en el mismo PC (Supabase local), así que lo puede leer.
// Solo con sesión. Devuelve { ultima: { cuando, ok, texto } | null, precios: { SÍMBOLO: precio } } (§420: los de la última pasada).
import fs from 'fs'
import os from 'os'
import path from 'path'
import { exigeAuth } from '../../lib/verificaJwt'
import { ultimaPasada } from '../../lib/alertas/comprobadorEstado'

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const auth = await exigeAuth('alertas-estado', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const f = path.join(os.homedir(), 'Documents', 'TradingSimulator_alertas', '_registro.txt')
  let texto = ''
  try { const st = fs.statSync(f); const fd = fs.openSync(f, 'r'); const n = Math.min(st.size, 20000); const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); texto = b.toString('utf8') } catch (_) {}
  let precios = {}
  try { precios = JSON.parse(fs.readFileSync(path.join(path.dirname(f), '_precios.json'), 'utf8')).precios || {} } catch (_) {}
  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).json({ ultima: ultimaPasada(texto), precios })
}

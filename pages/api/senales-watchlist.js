// pages/api/senales-watchlist.js — «Señales de la Watchlist» (§367; motor en lib/senales/watchlist.js).
//
// POST { senales: [{ id, ...señal }], simbolos: [...] } (como mucho MAX_SIMBOLOS por llamada: la pantalla los manda por tandas),
// con sesión (x-supa-jwt). Velas: las diarias CERRADAS de los últimos 5 años por el MISMO camino que «Actualizar precios», el
// filtro «Da señal de compra con…» del screener y el paso 1 (velasCerradasDe: la caché más lo último de Yahoo, con la vela de hoy
// si la sesión ya cerró). Las de los otros símbolos de las filas (SPY, QQQ…) se leen una vez por llamada.
// No guarda nada: { resultados: { [símbolo]: { [idSeñal]: { hace, fecha, tipo } | null | { error } } } }.
import { exigeAuth } from '../../lib/verificaJwt'
import { velasCerradasDe } from './screener-tecnico'
import { validaSenal, simbolosSenal, senalEnValor, MAX_SENALES } from '../../lib/senales/watchlist'

export const config = { maxDuration: 60 }
export const MAX_SIMBOLOS = 10
const CONCURRENCIA = 5
const SIMBOLO_OK = /^[A-Z0-9.^=-]{1,20}$/
const MAX_CUERPO = 200000

export function erroresPeticion(body) {
  const e = []
  const ss = body?.senales, simbolos = body?.simbolos
  if (!Array.isArray(simbolos) || !simbolos.length || simbolos.length > MAX_SIMBOLOS || !simbolos.every(s => typeof s === 'string' && SIMBOLO_OK.test(s)))
    e.push(`hacen falta de 1 a ${MAX_SIMBOLOS} símbolos válidos`)
  if (!Array.isArray(ss) || !ss.length || ss.length > MAX_SENALES || JSON.stringify(ss).length > MAX_CUERPO) e.push(`hacen falta de 1 a ${MAX_SENALES} señales`)
  else ss.forEach((s, k) => {
    if (s?.id == null || String(s.id) === '') e.push(`la señal ${k + 1} no tiene id`)
    const er = validaSenal(s); if (er.length) e.push(`la señal «${s?.nombre || k + 1}»: ${er[0]}`)
  })
  return e
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const auth = await exigeAuth('senales-watchlist', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const jwt = req.headers['x-supa-jwt']
  const errs = erroresPeticion(req.body)
  if (errs.length) return res.status(400).json({ error: errs.join('; ') })
  const { senales, simbolos } = req.body
  const cache = {}
  const carga = async (s) => { if (!(s in cache)) { try { cache[s] = await velasCerradasDe(s, jwt) } catch (_) { cache[s] = [] } } return cache[s] }
  for (const t of new Set(senales.flatMap(simbolosSenal))) await carga(t)
  const resultados = {}
  for (let i = 0; i < simbolos.length; i += CONCURRENCIA) {
    await Promise.all(simbolos.slice(i, i + CONCURRENCIA).map(async (simbolo) => {
      await carga(simbolo)
      const velasDe = (s) => cache[s] || null
      resultados[simbolo] = {}
      for (const s of senales) {
        try { resultados[simbolo][s.id] = senalEnValor(s, simbolo, velasDe) } catch (e) { resultados[simbolo][s.id] = { error: e?.message || 'fallo' } }
      }
    }))
  }
  return res.status(200).json({ resultados })
}

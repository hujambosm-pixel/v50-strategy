// pages/api/screener-oportunidades.js — §351: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4).
//
// POST { simbolos: [...] } (como mucho MAX_SIMBOLOS por llamada: la pantalla los manda por tandas), con sesión (x-supa-jwt).
// Por cada símbolo: las velas diarias cerradas de los últimos 5 años por el MISMO camino que «Actualizar precios» y «Da señal de
// compra con…» (velasCerradasDe de pages/api/screener-tecnico.js) y oportunidadesDe (lib/screener/oportunidades.js) sobre la última.
// No guarda nada: responde { resultados: [{ simbolo, ultima, oportunidades: [...] } | { simbolo, oportunidades: null, error }] }.
// Un fallo en un símbolo no para los demás.
import { exigeAuth } from '../../lib/verificaJwt'
import { velasCerradasDe } from './screener-tecnico'
import { oportunidadesDe } from '../../lib/screener/oportunidades'

export const config = { maxDuration: 60 }
export const MAX_SIMBOLOS = 10
const CONCURRENCIA = 5
const SIMBOLO_OK = /^[A-Z0-9.^=-]{1,20}$/

export const simbolosValidos = (s) => Array.isArray(s) && s.length > 0 && s.length <= MAX_SIMBOLOS && s.every(x => typeof x === 'string' && SIMBOLO_OK.test(x))

export async function unSimbolo(simbolo, jwt, lee = velasCerradasDe) {
  const velas = await lee(simbolo, jwt)
  if (!velas.length) return { simbolo, oportunidades: null, error: 'sin velas' }
  const r = oportunidadesDe(velas)
  return r ? { simbolo, ultima: r.ultima, oportunidades: r.oportunidades } : { simbolo, oportunidades: null, error: 'sin velas' }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const auth = await exigeAuth('screener-oportunidades', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const jwt = req.headers['x-supa-jwt']
  const simbolos = req.body?.simbolos
  if (!simbolosValidos(simbolos)) return res.status(400).json({ error: `hacen falta de 1 a ${MAX_SIMBOLOS} símbolos válidos` })
  const resultados = []
  for (let i = 0; i < simbolos.length; i += CONCURRENCIA) {
    const tanda = await Promise.all(simbolos.slice(i, i + CONCURRENCIA).map(s =>
      unSimbolo(s, jwt).catch(e => ({ simbolo: s, oportunidades: null, error: e?.message || 'fallo' }))))
    resultados.push(...tanda)
  }
  return res.status(200).json({ resultados })
}

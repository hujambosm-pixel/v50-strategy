// pages/api/para-hoy.js — «Para hoy» y la ficha de un valor (docs/builder.md §427; motor en lib/paraHoy.js).
//
// POST { estrategias: [{ id, definition, params }], simbolos: [...] (como mucho MAX_SIMBOLOS: la pantalla los manda por tandas), historia? }
// con sesión (x-supa-jwt). Velas: las diarias CERRADAS de los últimos 5 años, por el mismo camino que las señales de la Watchlist.
// { resultados: { [símbolo]: { cierre, antes, fecha, faltan? (días sin precio), planes: { [id]: plan | null | { error } } } } }. Con historia: true (un solo símbolo), en
// lugar de planes, historia: [{ anios, desde, mantener: { cagr, caida }, estrategias: { [id]: { r, cagr, caida, ops } | null | { error } } }] de los últimos 3, 5 y 10 años (§455).
// No guarda nada.
import { exigeAuth } from '../../lib/verificaJwt'
import { velasCerradasDe } from './screener-tecnico'
import { tickersDe } from '../../lib/fotoEstrategia'
import { esDefinicionEditor } from '../../lib/editor/fuente'
import { validaDefinicion } from '../../lib/editor/definicion'
import { MERCADO } from '../../lib/screener/tecnico'
import { planDe, historiaDe, medidasDe } from '../../lib/paraHoy'

export const config = { maxDuration: 60 }
export const MAX_SIMBOLOS = 10, MAX_ESTRATEGIAS = 40, PERIODOS_HISTORIA = [3, 5, 10], ANIOS_VELAS = 15   // 15: los 10 últimos y lo que necesitan antes los indicadores
const CONCURRENCIA = 5, SIMBOLO_OK = /^[A-Z0-9.^=-]{1,20}$/, MAX_CUERPO = 400000
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }

export function erroresPeticion(b) {
  const e = [], es = b?.estrategias, ss = b?.simbolos
  if (!Array.isArray(ss) || !ss.length || ss.length > (b?.historia ? 1 : MAX_SIMBOLOS) || !ss.every(s => typeof s === 'string' && SIMBOLO_OK.test(s))) e.push(b?.historia ? 'con la historia, un solo símbolo válido' : `hacen falta de 1 a ${MAX_SIMBOLOS} símbolos válidos`)
  if (!Array.isArray(es) || !es.length || es.length > MAX_ESTRATEGIAS || JSON.stringify(es).length > MAX_CUERPO) e.push(`hacen falta de 1 a ${MAX_ESTRATEGIAS} estrategias`)
  else for (const x of es) {
    if (!x?.id || !esDefinicionEditor(x.definition)) { e.push('las estrategias tienen que ser de tarjetas'); break }
    const er = validaDefinicion(x.definition); if (er.length) { e.push(`una estrategia no es válida: ${er[0]}`); break }
  }
  return e
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const auth = await exigeAuth('para-hoy', req, null)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  const errs = erroresPeticion(req.body)
  if (errs.length) return res.status(400).json({ error: errs.join('; ') })
  const jwt = req.headers['x-supa-jwt'], { simbolos, historia } = req.body, anios = historia ? ANIOS_VELAS : undefined
  const es = req.body.estrategias.map(x => { const p = params(x.params); return { id: x.id, def: x.definition, params: p, intervalo: p.intervalo === 'semanal' ? 'semanal' : 'diario' } })
  const referencias = {}
  for (const t of new Set(es.flatMap(x => tickersDe(x.def)))) { try { referencias[t] = await velasCerradasDe(t, jwt, anios) } catch (_) { referencias[t] = [] } }
  // Los días de bolsa recientes, por el SPY: si a un valor de EE. UU. le falta alguno, se dice (sus cuentas pueden cambiar).
  let sesiones = []
  try { sesiones = (await velasCerradasDe(MERCADO, jwt)).slice(-10).map(v => v.date) } catch (_) {}
  const cada = (velas, f) => Object.fromEntries(es.map(x => { try { return [x.id, f({ ...x, velas, referencias })] } catch (e) { return [x.id, { error: e?.message || 'fallo' }] } }))
  const uno = async (s) => {
    const velas = await velasCerradasDe(s, jwt, anios), n = velas.length
    if (n < 2) return { error: 'sin velas' }
    const base = { cierre: velas[n - 1].close, antes: velas[n - 2].close, fecha: velas[n - 1].date }
    const hay = new Set(velas.slice(-15).map(v => v.date)), faltan = /[.^=]/.test(s) || velas.length < 15 ? [] : sesiones.filter(f => f < base.fecha && !hay.has(f))
    if (faltan.length) base.faltan = faltan
    if (!historia) return { ...base, planes: cada(velas, planDe) }
    return { ...base, historia: PERIODOS_HISTORIA.map(a => {
      const desde = velas.find(v => v.date >= `${Number(base.fecha.slice(0, 4)) - a}${base.fecha.slice(4)}`).date
      return { anios: a, desde, mantener: medidasDe([{ entryDate: desde, entryPrice: velas.find(v => v.date === desde).open }], velas, desde), estrategias: cada(velas, (x) => historiaDe({ ...x, desde })) }
    }) }
  }
  const resultados = {}
  for (let i = 0; i < simbolos.length; i += CONCURRENCIA) await Promise.all(simbolos.slice(i, i + CONCURRENCIA).map(async s => { resultados[s] = await uno(s).catch(e => ({ error: e?.message || 'fallo' })) }))
  return res.status(200).json({ resultados })
}

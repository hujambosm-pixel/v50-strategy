// lib/fotoEstrategia.js — la FOTO de una estrategia de tarjetas y su REGLA (docs/builder.md §44, §64 y §430): lo que guardan los planes, las
// alertas y las señales de una estrategia, y cómo se prepara un periodo para calcularla. Sin pantalla ni base de datos.
import { interpreta } from './editor/interprete'
import { paraHuella } from './editor/definicion'
import { esDefinicionEditor } from './editor/fuente'
import { calentamientoDe } from './builder/senales'
import { leeFiltro } from './builder/tarjetas'
import { recortaConCalentamiento } from './periodo'
import { huella, jsonCanonico } from './lotesLab'

const copia = (x) => JSON.parse(JSON.stringify(x))
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }

// La foto de una fila de `strategies`: su id, su nombre, su definición y sus valores (params como objeto).
export const fotoDe = (fila) => copia({ id: fila.id, name: fila.name, definition: fila.definition, params: params(fila.params) })
export const huellaEstrategia = (fila) => huella(fotoDe(fila))
// §64: la REGLA de una foto: lo que decide si un resultado o un plan son de la estrategia de ahora. Sin el nombre ni la descripción (paraHuella).
export const reglaDeFoto = (foto) => { try { return jsonCanonico(paraHuella(foto.definition, params(foto.params))) } catch (_) { return null } }
export const esDeTarjetas = (fila) => !!fila && esDefinicionEditor(fila.definition)

// Los índices que usa la regla (filtro de mercado y filas del filtro sobre otro valor): hay que pasar sus velas.
export function tickersDe(def) {
  const out = new Set()
  try { for (const f of leeFiltro(def).filas) if (f.quien && f.quien !== 'valor') out.add(f.quien) } catch (_) {}
  if (def?.filtroMercado?.ticker) out.add(def.filtroMercado.ticker)
  for (const f of Array.isArray(def?.filtrosExtra) ? def.filtrosExtra : []) if (f?.quien && f.quien !== 'valor') out.add(f.quien)   // §149
  return [...out]
}

// Lo que ve la estrategia en un periodo: las velas con su calentamiento hasta la última del periodo, las referencias recortadas
// igual, sus operaciones y cuántas entran en el periodo.
export function preparaPeriodo({ def, valores, velasValor, referencias = {}, desde, hasta, intervalo }) {
  const nCal = calentamientoDe(def, valores, intervalo)
  const corte = recortaConCalentamiento(velasValor, desde, hasta, nCal)
  if (!corte.periodo.length) return { nCal, corte, bars: [], reales: [], operaciones: 0 }
  const bars = corte.conCalentamiento, ultima = bars[bars.length - 1].date
  const refs = Object.fromEntries(Object.entries(referencias).map(([k, xs]) => [k, (xs || []).filter(b => b.date <= ultima)]))
  const r = interpreta(def, bars, valores, { referencias: refs, desde: corte.periodo[0].date })
  const reales = r.openPosition ? [...r.trades, r.openPosition] : r.trades
  const d0 = corte.periodo[0].date
  const operaciones = reales.filter(t => t.entryDate >= d0 && t.entryDate <= ultima).length
  return { nCal, corte, bars, refs, reales, operaciones }
}


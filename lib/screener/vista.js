// lib/screener/vista.js — el formato de una VISTA del screener (lo que se guarda en public.screener_vistas.vista) y las
// vistas de ejemplo (docs/screener.md). Lógica PURA.
//
// Formato 1: { tipo: 'vista_screener', version: 1, universo: { sp500, ndx, listas }, sectoresFuera: [sector…],
//   filtros: { id: { on, op, valor } } (todos los del catálogo que se pueden encender), pegRazonable: 2, verExigido: false }.
// verExigido (V9.1167): enseñar las columnas «Crec. exigido» y «Crec. esperado» (apagado por defecto).
// columnas (§21): las de la pestaña «Custom» (ids de lib/screener/columnas.js, en su orden) o null = «las de los filtros» (sector,
// precio y una por filtro encendido). Las vistas viejas, null.
// charts (§22): los ajustes de la pestaña «Charts» (tamaño, velas o línea, marco, EMA, volumen y las cifras de debajo):
// normalizaCharts de lib/screener/graficos.js. Las vistas viejas, los de por defecto.
// Los filtros con conEstrategia («Da señal de compra con…», §11) guardan además estrategia: el id de la estrategia (o null), y (§399)
// velas: 'diario' | 'semanal' con las que se calcula, o null = las de la estrategia (sin velas por defecto, diarias).
// Los filtros con extra (§40, «Aguanta la corrección») guardan además su segunda casilla (minCaida, por defecto 3); las vistas viejas, la de por defecto.
// oportunidades (§360): los filtros de cada patrón de la pestaña «Oportunidades» (normalizaFiltrosOpor de lib/screener/oportunidades.js);
// null = todos apagados (las vistas viejas).
// Lo que no se guarda (es de la pantalla): el orden de la tabla, el buscador y «ver también los que no pasan».
import { FILTROS_ACTIVOS } from './filtros'
import { SECTORES_FUERA_POR_DEFECTO } from './sectores'
import { columnasLimpias } from './columnas'
import { normalizaCharts } from './graficos'
import { normalizaFiltrosOpor } from './oportunidades'

export const PEG_RAZONABLE = 2

// Una vista nueva: todos los filtros apagados con sus valores por defecto; `on` = ids encendidos; `valores` y `ops` cambian
// los de algunos filtros.
export function vistaNueva({ on = [], valores = {}, ops = {}, sectoresFuera = SECTORES_FUERA_POR_DEFECTO } = {}) {
  const filtros = {}
  for (const f of FILTROS_ACTIVOS) filtros[f.id] = { on: on.includes(f.id), op: ops[f.id] || f.op || null, valor: valores[f.id] ?? (f.valor ?? null), ...(f.conEstrategia ? { estrategia: null, velas: null } : {}), ...(f.extra ? { [f.extra.clave]: f.extra.defecto } : {}) }
  return { tipo: 'vista_screener', version: 1, universo: { sp500: true, ndx: true, listas: true }, sectoresFuera: [...sectoresFuera], filtros, pegRazonable: PEG_RAZONABLE, verExigido: false, columnas: null, charts: normalizaCharts(null, columnasLimpias), oportunidades: null }
}

// Las vistas de ejemplo (decididas con Sergi el 08/11, nombres genéricos). «Rentabilidad y poca deuda» lleva, como en el boceto,
// también «Precio frente a la EMA 200» (≥ 0 %, desde la parte 2: solo cambia las vistas de ejemplo que se creen a partir de ahora).
export const VISTAS_EJEMPLO = [
  { nombre: 'Rentabilidad y poca deuda', vista: vistaNueva({ on: ['roce', 'roa', 'roeMejora', 'cajaCubre', 'cobInt', 'ema200'] }) },
  { nombre: 'Crecer a buen precio', vista: vistaNueva({ on: ['ventas5', 'fcf', 'de', 'pegEsp'], valores: { de: 0.5, pegEsp: 1 } }) },
  { nombre: 'Alerta de precio caro', vista: vistaNueva({ on: ['per', 'pegEsp'], valores: { per: 30, pegEsp: 3 }, ops: { per: '≥', pegEsp: '≥' }, sectoresFuera: [] }) },
]

// Completa una vista leída (de la base o de una versión anterior) con lo que le falte, sin cambiar lo que tiene: así un
// filtro nuevo del catálogo aparece apagado en las vistas viejas.
export function normalizaVista(v) {
  const base = vistaNueva({ sectoresFuera: Array.isArray(v?.sectoresFuera) ? v.sectoresFuera : SECTORES_FUERA_POR_DEFECTO })
  const filtros = { ...base.filtros }
  // Un op o un valor que no valen (p. ej. de los filtros que antes eran de sí o no, guardados con op y valor vacíos) toman los de
  // por defecto del catálogo: «ROE mejor que hace 3 años» encendido sigue encendido como «≥ 0 puntos».
  for (const [id, c] of Object.entries(v?.filtros || {})) if (filtros[id]) filtros[id] = {
    on: !!c?.on,
    op: c?.op === '≥' || c?.op === '≤' ? c.op : filtros[id].op,
    valor: c?.valor != null && Number.isFinite(Number(c.valor)) ? Number(c.valor) : filtros[id].valor,
    ...('estrategia' in filtros[id] ? { estrategia: c?.estrategia ?? null, velas: c?.velas === 'diario' || c?.velas === 'semanal' ? c.velas : null } : {}),
    ...extraDe(id, c, filtros[id]),
  }
  return { ...base, universo: { ...base.universo, ...(v?.universo || {}) }, filtros, pegRazonable: Number(v?.pegRazonable) > 0 ? Number(v.pegRazonable) : PEG_RAZONABLE, verExigido: !!v?.verExigido, columnas: columnasLimpias(v?.columnas), charts: normalizaCharts(v?.charts, columnasLimpias), oportunidades: normalizaFiltrosOpor(v?.oportunidades) }
}

// §40: la segunda casilla de un filtro (f.extra, p. ej. «… si el SPY cae al menos 3 %»): un número ≥ 0; si no vale, el de por defecto.
function extraDe(id, c, base) {
  const f = FILTROS_ACTIVOS.find(x => x.id === id)
  if (!f?.extra) return {}
  const x = Number(c?.[f.extra.clave])
  return { [f.extra.clave]: c?.[f.extra.clave] != null && c[f.extra.clave] !== '' && Number.isFinite(x) && x >= 0 ? x : base[f.extra.clave] }
}

// Para «cambios sin guardar»: la vista en texto canónico (claves ordenadas).
export function textoVista(v) {
  const ord = (x) => Array.isArray(x) ? x.map(ord) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ord(x[k])])) : x
  return JSON.stringify(ord(normalizaVista(v)))
}

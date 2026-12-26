// lib/optimizaListas.js — «Optimización», dentro de «Validar» (docs/builder.md §446): ¿aguanta la estrategia si cambio un poco sus números?
// Puro, salvo calculaCelda (pide /api/multibacktest con el MISMO cuerpo que «Mejores combinaciones», la definición cambiada y sin copias al azar).
//
// numerosDe(def): los números que se pueden cambiar. Un número que la regla repite (la SMA 225 de la compra, de la cancelación y del stop) es
// UNO: se cambia en todos sus sitios a la vez. Los números «$» de una definición con parámetros no se ofrecen (ninguna de las tarjetas los usa).
import { CONDICIONES_EDITOR } from './editor/definicion'
import { camposStop, nombreCond } from './builder/tarjetas'
import { cuerpoDe, reglaDeEstrategia, MOTOR } from './buscador'

const FAMILIAS = [['macd', 'MACD'], ['rsi', 'RSI'], ['impulse', 'Impulse MACD'], ['supertrend', 'SuperTrend'], ['bollinger', 'Bollinger']]
const SWING = new Set(['cierreSobreSwing', 'cierreBajoSwing', 'minimosCrecientes', 'maximosCrecientes', 'estructuraAlcista', 'swing', 'swingMinimo'])
const sinArt = (t) => { const x = String(t).replace(/^(Las|Los|El|La) /, ''); return x[0].toUpperCase() + x.slice(1) }
const enRuta = (o, ruta) => ruta.reduce((x, c) => x?.[c], o)
export const texto = (v) => typeof v === 'number' ? v.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false }) : '—'

// [{ id, nombre, corto, valor, entero, min, max, rutas: [[…]] }], en el orden en que salen en la regla (las medias, primero).
export function numerosDe(def) {
  const out = new Map()
  const pon = (id, nombre, corto, decl, ruta) => {
    const valor = enRuta(def, ruta); if (typeof valor !== 'number' || !Number.isFinite(valor)) return
    const k = `${id}|${valor}`, x = out.get(k), min = decl.min ?? (decl.tipo === 'entero' ? 1 : 0), max = decl.max ?? 1000
    if (x) { x.rutas.push(ruta); x.min = Math.max(x.min, min); x.max = Math.min(x.max, max) } else out.set(k, { id: k, nombre, corto, valor, entero: decl.tipo === 'entero', min, max, rutas: [ruta] })
  }
  const media = (tipo, decl, ruta) => pon(`media|${tipo}`, `Media ${tipo}`, tipo, { ...decl, tipo: 'entero' }, ruta)
  const swing = (clave, ruta) => pon(`swing|${clave}`, clave === 'izquierda' ? 'Swing: velas a la izquierda' : 'Swing: velas a la derecha', clave === 'izquierda' ? 'izquierda' : 'derecha', { tipo: 'entero', min: 1, max: 20 }, ruta)
  const cond = (c, ruta) => {
    for (const d of CONDICIONES_EDITOR[c.c]?.parametros || []) {
      if (d.tipo !== 'entero' && d.tipo !== 'numero') continue
      const r = [...ruta, 'p', d.clave], suf = d.clave.replace(/^periodo/, ''), tipo = /^periodo/.test(d.clave) ? c.p?.[`tipo${suf}`] : null
      if (tipo === 'EMA' || tipo === 'SMA') { media(tipo, d, r); continue }
      if (SWING.has(c.c) && (d.clave === 'izquierda' || d.clave === 'derecha')) { swing(d.clave, r); continue }
      const f = FAMILIAS.find(([p]) => c.c.startsWith(p)), et = d.etiqueta || d.clave
      if (f) pon(`${f[0]}|${d.clave}`, new RegExp(f[1]).test(et) ? et : `${f[1]}: ${et[0].toLowerCase()}${et.slice(1)}`, `${f[1]} ${d.clave}`, d, r)
      else pon(`${c.c}|${d.clave}`, `${et} («${nombreCond(c.c)}»)`, et, d, r)
    }
  }
  const anda = (x, ruta) => {
    if (Array.isArray(x)) return x.forEach((y, k) => anda(y, [...ruta, k]))
    if (!x || typeof x !== 'object') return
    if (CONDICIONES_EDITOR[x.c] && x.p) return cond(x, ruta)
    for (const [k, y] of Object.entries(x)) if (k !== 'p') anda(y, [...ruta, k])
  }
  anda(def?.entrada?.senal, ['entrada', 'senal']); anda(def?.entrada?.cancelar, ['entrada', 'cancelar'])
  const o = def?.entrada?.orden, ro = ['entrada', 'orden', 'nivel']
  if (o?.tipo === 'swing') { swing('izquierda', [...ro, 'izquierda']); swing('derecha', [...ro, 'derecha']) }
  else if (o?.tipo === 'supertrend') { pon('supertrend|periodo', 'SuperTrend: velas del ATR', 'SuperTrend periodo', { tipo: 'entero', min: 1, max: 200 }, [...ro, 'periodo']); pon('supertrend|k', 'SuperTrend: multiplicador', 'SuperTrend k', { min: 0.1, max: 20 }, [...ro, 'k']) }
  else if (o?.nivel?.velas != null) pon('orden|velas', 'Orden de compra: máximo de las N últimas velas', 'orden', { tipo: 'entero', min: 1, max: 250 }, [...ro, 'velas'])
  ;(def?.salidas || []).forEach((s, k) => { anda(s.si, ['salidas', k, 'si']); if (s.tipo === 'objetivo') pon('objetivo|multiploR', 'Objetivo: veces el riesgo', 'objetivo', { min: 0.1, max: 100 }, ['salidas', k, 'multiploR']); if (s.tipo === 'tope') pon('tope|velas', 'Salida por tiempo: velas', 'tiempo', { tipo: 'entero', min: 1, max: 1000 }, ['salidas', k, 'velas']) })
  ;(def?.stops || []).forEach((s, k) => {
    anda(s.si, ['stops', k, 'si'])
    for (const [ruta, que, decl] of camposStop(s)) {
      const r = ['stops', k, ...ruta]
      if (ruta[0] === 'si') continue   // los de su condición ya están
      if (s.tipo === 'emaMinimo' || ruta[0] === 'de') media('EMA', decl, r)
      else if (s.tipo === 'swingMinimo') swing(ruta[0], r)
      else if (s.tipo === 'supertrend') pon(`supertrend|${ruta[0]}`, ruta[0] === 'k' ? 'SuperTrend: multiplicador' : 'SuperTrend: velas del ATR', `SuperTrend ${ruta[0]}`, decl, r)
      else pon(`stop|${s.tipo}|${ruta.join('.')}`, `Stop: ${sinArt(que)[0].toLowerCase()}${sinArt(que).slice(1)}`, `stop ${ruta[ruta.length - 1] === 'k' ? 'ATR ×' : ''}`.trim(), decl, r)
    }
  })
  const xs = [...out.values()], medias = xs.filter(x => x.id.startsWith('media|')), peso = (x) => x.id.startsWith('media|') ? 0 : /^(orden|stop\|trailing)/.test(x.id) && x.valor <= 2 ? 2 : 1
  return xs.map(x => medias.length > 1 && x.id.startsWith('media|') ? { ...x, nombre: `${x.nombre} (la de ${x.valor})` } : x).sort((a, b) => peso(a) - peso(b))
}

// La definición con esos números cambiados: cambios = { id: valor }. La original no se toca.
export function conNumeros(def, numeros, cambios) {
  const d = JSON.parse(JSON.stringify(def))
  for (const [id, v] of Object.entries(cambios)) for (const r of numeros.find(n => n.id === id)?.rutas || []) enRuta(d, r.slice(0, -1))[r[r.length - 1]] = v
  return d
}

// Un paso «redondo», cerca del 10 % del número (los que llevan decimales, cerca de la cuarta parte): 225 → 25, 20 → 2, 10 → 1, 2 ATR → 0,5.
export function pasoDe({ valor, entero }) {
  const tope = Math.abs(valor) * (entero ? 0.125 : 0.25)
  let p = entero ? 1 : 0.05
  for (const x of entero ? [1, 2, 5, 10, 20, 25, 50, 100] : [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25]) if (x <= tope + 1e-9) p = x
  return p
}
// Los valores que se prueban: el tuyo y `lado` pasos por cada lado, sin salirse de lo permitido.
export function valoresDe(n, lado = 4, paso = pasoDe(n)) {
  const out = []
  for (let k = -lado; k <= lado; k++) { const v = +(n.valor + k * paso).toFixed(4); if (v >= n.min && v <= n.max && (!n.entero || Number.isInteger(v))) out.push(v) }
  return out
}
// Con un número, 4 pasos por lado (9 casillas); con dos, 2 por lado (25).
export function casillas(a, b = null, pasos = {}) {
  const xs = valoresDe(a, b ? 2 : 4, pasos[a.id]), ys = b ? valoresDe(b, 2, pasos[b.id]) : [null], ix = xs.indexOf(a.valor), iy = b ? ys.indexOf(b.valor) : 0, out = []
  ys.forEach((y, j) => xs.forEach((x, i) => {
    const cambios = { ...(x !== a.valor ? { [a.id]: x } : {}), ...(b && y !== b.valor ? { [b.id]: y } : {}) }, tuya = i === ix && j === iy
    out.push({ x, y, cambios, clave: claveCelda(cambios), tuya, vecina: !tuya && (b ? Math.abs(i - ix) <= 1 && Math.abs(j - iy) <= 1 : Math.abs(i - ix) <= 2) })
  }))
  return { xs, ys, celdas: out }
}
export const claveCelda = (cambios) => Object.keys(cambios).sort().map(k => `${k}=${cambios[k]}`).join(';')

// ── El resultado ──
export const NIVELES = {
  aguanta: { nombre: 'Aguanta', chip: 'supera', frase: 'Con números parecidos gana casi lo mismo: no depende de haber acertado con uno.' },
  medias: { nombre: 'A medias', chip: 'borrador', frase: 'Con números parecidos sigue ganando al S&P 500, pero pierde buena parte de la ventaja.' },
  depende: { nombre: 'Depende del número', chip: 'noSupera', frase: 'Con números parecidos deja de ganar al S&P 500: puede ser casualidad.' },
  sin: { nombre: 'Sin ventaja que comprobar', chip: 'neutro', frase: 'Con tus números no gana al S&P 500.' },
}
const mediana = (a) => { const x = [...a].sort((p, q) => p - q), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2 }
// tuya y vecinas: lo ganado al año (2016–2025), en %. sp: el del S&P 500. null si faltan casillas (hacen falta la tuya y al menos dos vecinas).
export function veredicto({ tuya, vecinas, sp }) {
  const v = (vecinas || []).filter(Number.isFinite)
  if (!Number.isFinite(tuya) || !Number.isFinite(sp) || v.length < 2) return null
  const ganan = v.filter(x => x > sp).length, tipica = mediana(v), base = { ganan, total: v.length, tipica, peor: Math.min(...v) }
  if (tuya <= sp) return { nivel: 'sin', ...base }
  if (ganan / v.length < 0.75) return { nivel: 'depende', ...base }
  return { nivel: (tipica - sp) / (tuya - sp) >= 2 / 3 ? 'aguanta' : 'medias', ...base }
}

// ── En este navegador: lo ya calculado ──
// La clave cambia si cambia la regla de la estrategia, la lista, las velas, los ajustes o la versión del cálculo: entonces se calcula de nuevo.
export const CLAVE_OPTIMIZA = 'validar.optimizacion', MAX_GUARDADAS = 40
export const claveDeMapa = ({ estrategia, lista, intervalo, ajustes }) => [estrategia.id, lista.id, lista.regla, reglaDeEstrategia(estrategia), intervalo, MOTOR, JSON.stringify(ajustes)].join('|')
export function leeOptimiza(almacen) { try { const x = JSON.parse(almacen.getItem(CLAVE_OPTIMIZA)); if (x?.v === 1 && x.mapas) return x } catch (_) {} return { v: 1, mapas: {} } }
export function guardaCelda(almacen, clave, celda, res) {
  const x = leeOptimiza(almacen), m = x.mapas[clave] || { celdas: {} }
  x.mapas[clave] = { cuando: new Date().toISOString(), celdas: { ...m.celdas, [celda]: res } }
  for (const k of Object.keys(x.mapas).sort((a, b) => x.mapas[b].cuando.localeCompare(x.mapas[a].cuando)).slice(MAX_GUARDADAS)) delete x.mapas[k]
  try { almacen.setItem(CLAVE_OPTIMIZA, JSON.stringify(x)) } catch (_) {}
}

// Una casilla: { r, d, ops, sp } o { error } si esos números no valen juntos (p. ej. la media rápida más larga que la lenta).
export async function calculaCelda({ estrategia, definicion, intervalo, simbolos, peticion, ajustes, apiFetch }) {
  const { strategyId, isNoStrategy, ...cuerpo } = cuerpoDe({ estrategia, simbolos, peticion, ajustes })
  const p = typeof estrategia.params === 'string' ? JSON.parse(estrategia.params || '{}') : (estrategia.params || {})
  const res = await apiFetch('/api/multibacktest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...cuerpo, intervalo, definicionEditor: definicion, paramsEditor: { ...p, intervalo }, buscador: { copias: 0, ordenes: 0, semilla: 'optimiza' } }) })
  const j = await res.json().catch(() => null)
  if (res.status === 422) return { error: j?.error || 'Esos números no valen juntos.' }
  if (!res.ok || !j?.r || !j.sp) throw new Error(j?.error || `error ${res.status}`)
  return { r: j.r, d: j.d, ops: j.ops, sp: j.sp.r }
}

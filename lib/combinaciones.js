// lib/combinaciones.js — LEER y GUARDAR «Mejores combinaciones» en la base (tabla public.backtesting_combinaciones,
// sql/backtesting_combinaciones.sql; docs/builder.md §426). Una fila por usuario y combinación; la RLS deja ver y tocar solo lo suyo.
// ctx: { url, headers, fetch? } (ctxConSesion de lib/supabase.js). enHoy (encendida para «Para hoy») va aparte de las cifras: volver a
// calcular una combinación no la apaga.
import { esVariante } from './buscador'
const T = 'backtesting_combinaciones'
const falla = async (r, que) => { let m = ''; try { m = (await r.json())?.message || '' } catch (_) {} throw new Error(`No se pudo ${que} (HTTP ${r.status}${m ? `: ${m}` : ''}).`) }
const json = (h) => ({ ...h, 'Content-Type': 'application/json' })
const de = (clave) => `clave=eq.${encodeURIComponent(clave)}`

// { clave: { ...fila, enHoy } }. variantes: también las calculadas en «Validar» con otro número de posiciones (§472); los demás solo ven las de siempre.
export async function leerCombinaciones({ url, headers, fetch: f = fetch }, { variantes = false } = {}) {
  const r = await f(`${url}/rest/v1/${T}?select=clave,fila,en_hoy`, { headers })
  if (!r.ok) await falla(r, 'leer las combinaciones guardadas')
  return Object.fromEntries((await r.json()).filter(x => x?.fila?.r && x.fila.sp && (variantes || !esVariante(x.clave))).map(x => [x.clave, { ...x.fila, clave: x.clave, enHoy: !!x.en_hoy }]))
}
export async function guardarCombinaciones({ url, headers, fetch: f = fetch }, filas) {
  if (!filas.length) return
  const cuerpo = filas.map(({ enHoy, ...fila }) => ({ clave: fila.clave, fila }))
  const r = await f(`${url}/rest/v1/${T}?on_conflict=user_id,clave`, { method: 'POST', headers: { ...json(headers), Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(cuerpo) })
  if (!r.ok) await falla(r, 'guardar la combinación')
}
export async function encenderCombinacion({ url, headers, fetch: f = fetch }, clave, si) {
  const r = await f(`${url}/rest/v1/${T}?${de(clave)}`, { method: 'PATCH', headers: { ...json(headers), Prefer: 'return=minimal' }, body: JSON.stringify({ en_hoy: !!si }) })
  if (!r.ok) await falla(r, 'guardar el cambio')
}
// §430: al borrar una estrategia, todos sus resultados (la clave empieza por su id).
export async function borrarCombinacionesDe({ url, headers, fetch: f = fetch }, estrategiaId) {
  const r = await f(`${url}/rest/v1/${T}?clave=like.${encodeURIComponent(`${estrategiaId}|*`)}`, { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } })
  if (!r.ok) await falla(r, 'borrar sus resultados')
}
export async function borrarCombinacion({ url, headers, fetch: f = fetch }, clave) {
  const r = await f(`${url}/rest/v1/${T}?${de(clave)}`, { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } })
  if (!r.ok) await falla(r, 'borrar la combinación')
}

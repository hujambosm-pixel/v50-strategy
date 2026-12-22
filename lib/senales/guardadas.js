// lib/senales/guardadas.js — LEER y GUARDAR las señales de la Watchlist (§368). Van en la tabla de siempre, public.conditions (RLS:
// cada uno ve y toca solo lo suyo), con type = 'senal' y la señal entera en params (lib/senales/watchlist.js). Sin cambios en la base:
// la tabla ya tiene name, type, params (jsonb) y active. ctx: { url, headers, fetch? } (ctxConSesion de lib/supabase.js).
// Las condiciones viejas (los 4 tipos propios) siguen en la misma tabla con su type de siempre; senalDeFila las lee como señales.
import { validaSenal, senalDesdeCondicion } from './watchlist'
import { planAviso } from './avisos'

export const TIPO = 'senal'
const falla = async (r, que) => { let m = ''; try { m = (await r.json())?.message || '' } catch (_) {} throw new Error(`No se pudo ${que} (HTTP ${r.status}${m ? `: ${m}` : ''}).`) }
const json = (headers) => ({ ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' })

// Una fila de la tabla → la señal (con id y activa). Las viejas, convertidas (null si no tienen equivalente).
export function senalDeFila(f) {
  if (!f) return null
  const s = f.type === TIPO ? f.params : senalDesdeCondicion(f)
  if (!s) return null
  return { ...s, nombre: f.name || s.nombre, id: f.id, activa: f.active !== false, vieja: f.type !== TIPO }
}
// La señal → lo que se escribe en la fila.
export const filaDeSenal = (s) => {
  const { id, activa, vieja, ...resto } = s
  return { name: String(resto.nombre || '').trim(), type: TIPO, params: resto, active: activa !== false }
}

export async function leerSenales({ url, headers, fetch: f = fetch }) {
  const r = await f(`${url}/rest/v1/conditions?select=*&order=created_at.asc`, { headers })
  if (!r.ok) await falla(r, 'leer tus señales')
  return (await r.json()).map(senalDeFila).filter(Boolean)
}
// Crea una señal o la cambia (si lleva id; una vieja pasa a guardarse como señal en su misma fila).
export async function guardarSenal({ url, headers, fetch: f = fetch }, s) {
  const e = validaSenal(s)
  if (e.length) throw new Error(e.join(' '))
  const cuerpo = filaDeSenal(s)
  const r = s.id
    ? await f(`${url}/rest/v1/conditions?id=eq.${encodeURIComponent(s.id)}`, { method: 'PATCH', headers: json(headers), body: JSON.stringify(cuerpo) })
    : await f(`${url}/rest/v1/conditions`, { method: 'POST', headers: json(headers), body: JSON.stringify({ ...cuerpo, description: '', source: 'manual' }) })
  if (!r.ok) await falla(r, 'guardar la señal')
  return senalDeFila((await r.json())[0])
}
export async function encenderSenal({ url, headers, fetch: f = fetch }, id, activa) {
  const r = await f(`${url}/rest/v1/conditions?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: json(headers), body: JSON.stringify({ active: !!activa }) })
  if (!r.ok) await falla(r, activa ? 'encender la señal' : 'apagar la señal')
  return true
}
export async function borrarSenal({ url, headers, fetch: f = fetch }, id) {
  const r = await f(`${url}/rest/v1/conditions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } })
  if (!r.ok) await falla(r, 'borrar la señal')
  return true
}

// §369: «🔔 Avisarme»: deja la alerta de la señal (public.alertas) como diga la señal (lib/senales/avisos.js planAviso).
// Para quitarla (señal borrada o sin «avisar»), s = { id, avisar: false }. Devuelve lo hecho ({ crear } | { cambiar } | { borrar }).
export async function sincronizaAviso({ url, headers, fetch: f = fetch }, s) {
  const r = await f(`${url}/rest/v1/alertas?tipo=eq.condicion&ambito=eq.lista&select=id,tipo,ambito,ambito_id,activa,regla`, { headers })
  if (!r.ok) await falla(r, 'leer el aviso de la señal')
  const plan = planAviso(s, await r.json())
  if (plan.crear) { const c = await f(`${url}/rest/v1/alertas`, { method: 'POST', headers: json(headers), body: JSON.stringify(plan.crear) }); if (!c.ok) await falla(c, 'poner el aviso de la señal') }
  if (plan.cambiar) { const c = await f(`${url}/rest/v1/alertas?id=eq.${encodeURIComponent(plan.cambiar.id)}`, { method: 'PATCH', headers: json(headers), body: JSON.stringify(plan.cambiar.cambios) }); if (!c.ok) await falla(c, 'cambiar el aviso de la señal') }
  for (const id of plan.borrar || []) { const c = await f(`${url}/rest/v1/alertas?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } }); if (!c.ok) await falla(c, 'quitar el aviso de la señal') }
  return plan
}

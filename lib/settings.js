import { getSupaUrl, getSupaH, hayConfigSupabase } from './supabase'

export const SETTINGS_KEY = 'v50_settings'

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')
    // §456: los ajustes del ranking antiguo ya no existen; se van con el próximo guardado.
    if (s && 'ranking' in s) delete s.ranking
    return s
  } catch(_){ return {} }
}
export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)) } catch(_) {}
}

// user_settings filtrada por user_id (auth.uid() via RLS).
// PATCH con upsert: si no existe la fila la crea; si existe la actualiza.
export async function saveSettingsRemote(s) {
  saveSettings(s)
  try {
    await fetch(`${getSupaUrl()}/rest/v1/user_settings`, {
      method:'POST',
      headers:{...getSupaH(),'Prefer':'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify({settings:s, updated_at:new Date().toISOString()})
    })
  } catch(_) {}
}
export async function loadSettingsRemote() {
  // Sin configuración no se intenta: la petición saldría contra el propio dominio, daría 404 y el
  // `if(!res.ok) return null` de abajo lo tragaría sin dejar rastro. Es el circulo vicioso que tenia
  // esto: los ajustes guardan la URL, y para leerlos hace falta la URL.
  if (!hayConfigSupabase()) {
    console.error('[settings] Sin configuración de Supabase: no se cargan los ajustes remotos. '
      + 'Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en el entorno, '
      + 'o la URL y la clave en Ajustes → Integraciones.')
    return null
  }
  try {
    // user_id filtrado automáticamente por RLS (auth.uid() = user_id)
    const res = await fetch(`${getSupaUrl()}/rest/v1/user_settings?select=settings&order=updated_at.desc&limit=1`, {headers:getSupaH()})
    if(!res.ok) return null
    const data = await res.json()
    if(data?.[0]?.settings && Object.keys(data[0].settings).length > 0) return data[0].settings
    return null
  } catch(_){ return null }
}

// lib/replay/guardados.js — GUARDAR y ABRIR los Replays (tabla public.simulaciones, sql/simulaciones.sql; docs/builder.md §232).
// ctx: { url, headers, fetch? } (ctxConSesion de lib/supabase.js, como los dibujos). La RLS deja ver y tocar solo lo de cada usuario.
// §480: mientras practicas se guarda SOLO una copia desde la primera orden (por si se cierra el navegador); al salir se pregunta si se queda.
// En «estado» va el estado del motor (lib/replay/motor.js) y, para la lista, un «resumen» { final, pct, operaciones } calculado al guardar.
import { cifras } from './motor'
import { esDeVer, NOMBRE_VELAS } from './horas'

const falla = async (r, que) => { let m = ''; try { m = (await r.json())?.message || '' } catch (_) {} throw new Error(`No se pudo ${que} (HTTP ${r.status}${m ? `: ${m}` : ''}).`) }
const fmt = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '')

// El nombre que se propone: «^GSPC · desde 20/11/2025».
// §253: con varios valores, «8 valores · desde 20/11/2025».
export const nombreDe = (estado) => `${(estado?.valores || []).length > 1 ? `${estado.valores.length} valores` : (estado?.valores || [])[0] || 'Replay'} · desde ${fmt(estado?.desde)}${esDeVer(estado?.intervalo) ? ` · velas ${NOMBRE_VELAS[estado.intervalo]}` : ''}`.slice(0, 120)
// §480: ¿has hecho algo? (alguna orden o «Ejecutar solo»). Solo haber avanzado velas no cuenta: ni se guarda ni se pregunta.
export const hasOperado = (estado) => !!estado && ((estado.acciones || []).length > 0 || (estado.auto || []).length > 0)
// Lo que cuenta como cambio de un Replay guardado (los retrocesos y el resumen, no).
export const huella = (e) => JSON.stringify([e?.valores, e?.desde, e?.hoy, e?.acciones || [], e?.auto || [], e?.capitalInicial ?? null, e?.comision ?? null, e?.ejecucion ?? null, e?.borradas || [], !!e?.terminada])

// Lo que se guarda: el estado del motor + el resumen para la lista.
export function paraGuardar(estado, velas, r) {
  const { resumen, ...e } = estado || {}
  let res = null
  try { const c = cifras(e, velas, r); res = { final: c.final, pct: c.pct, operaciones: c.operaciones } } catch (_) {}
  return { ...e, resumen: res }
}
// Lo que se abre: el estado del motor sin el resumen.
export const deGuardado = (estado) => { const { resumen, ...e } = estado || {}; return { retrocesos: 0, terminada: false, acciones: [], ...e } }

export async function leerSimulaciones({ url, headers, fetch: f = fetch }) {
  const r = await f(`${url}/rest/v1/simulaciones?select=id,tipo,nombre,estado,creada,actualizada&tipo=eq.replay&order=actualizada.desc`, { headers })
  if (!r.ok) await falla(r, 'leer tus replays')
  const j = await r.json()
  return Array.isArray(j) ? j : []
}

export async function crearSimulacion({ url, headers, fetch: f = fetch }, nombre, estado) {
  const r = await f(`${url}/rest/v1/simulaciones`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ tipo: 'replay', nombre: String(nombre || '').trim().slice(0, 120) || 'Replay', estado }) })
  if (!r.ok) await falla(r, 'guardar el replay')
  const j = await r.json()
  return (Array.isArray(j) ? j[0] : j)?.id || null
}

export async function guardarSimulacion({ url, headers, fetch: f = fetch }, id, cambios) {
  const body = {}
  if (cambios.nombre != null) body.nombre = String(cambios.nombre).trim().slice(0, 120) || 'Replay'
  if (cambios.estado != null) body.estado = cambios.estado
  const r = await f(`${url}/rest/v1/simulaciones?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(body) })
  if (!r.ok) await falla(r, 'guardar el replay')
  return true
}

export async function borrarSimulacion({ url, headers, fetch: f = fetch }, id) {
  const r = await f(`${url}/rest/v1/simulaciones?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } })
  if (!r.ok) await falla(r, 'borrar el replay')
  return true
}

// Buscar en la lista sin distinguir mayúsculas ni acentos (nombre y valor).
const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const filtraSimulaciones = (filas, q) => { const t = llano(q).trim(); return t ? (filas || []).filter(x => llano(`${x.nombre} ${(x.estado?.valores || []).join(' ')}`).includes(t)) : (filas || []) }

// La línea de la ventana de salir: «vas por el 02/06/2025 · 1 operación · +1,9 %».
export const resumenSalida = (d) => { const o = d?.resumen?.operaciones ?? 0, p = d?.resumen?.pct
  return `Vas por el ${fmt(d?.hoy)} · ${o} ${o === 1 ? 'operación' : 'operaciones'}${p == null ? '' : ` · ${p < 0 ? '−' : '+'}${Math.abs(p).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`}` }

// §480: la SESIÓN de guardado de un Replay abierto (la misma con uno y con varios valores). Todo va en cola: una petición detrás de otra.
// inicial: { id, nombre, estado (el de la base, si ya estaba guardado) }. avisa({ id, nombre, estado }) = lo que enseña el panel.
export function sesionReplay(ctx, { id = null, nombre = '', estado = null } = {}, avisa = () => {}) {
  const s = { id, nombre, original: id ? estado : null, renombrado: false, ultimo: '', tocada: false, cola: Promise.resolve(), cerrada: false }
  const enCola = (f) => { const p = s.cola.then(f); s.cola = p.catch(() => {}); return p }
  const di = (t) => { if (!s.cerrada) avisa({ id: s.id, nombre: s.nombre, estado: t }) }
  // ¿Hay que preguntar al salir? Nuevo: si has operado o le has puesto nombre. Guardado: solo si ha cambiado.
  s.pregunta = (e) => !!ctx && !!e && (s.original ? huella(e) !== huella(s.original) : hasOperado(e) || s.renombrado)
  // La copia automática. hazDatos() = el estado con su resumen (se calcula solo si hace falta). Devuelve la promesa (falla si la base falla).
  s.guarda = (e, hazDatos, fuerza = false) => {
    if (!ctx || !e || (!fuerza && !s.id && !hasOperado(e)) || (!fuerza && s.original && !s.tocada && huella(e) === huella(s.original))) return Promise.resolve(false)
    const datos = hazDatos(), json = JSON.stringify(datos)
    if (json === s.ultimo) return s.cola.then(() => true)
    s.ultimo = json; s.tocada = true; di('guardando')
    return enCola(async () => {
      try { if (s.id) await guardarSimulacion(ctx, s.id, { estado: datos }); else s.id = await crearSimulacion(ctx, s.nombre || nombreDe(e), datos); di('guardado'); return true }
      catch (x) { s.ultimo = ''; di(String(x?.message || 'no se pudo guardar')); throw x }
    })
  }
  s.renombra = (n) => { s.nombre = n; s.renombrado = true; di(s.id ? 'guardado' : '')
    return enCola(async () => { if (s.id && ctx) await guardarSimulacion(ctx, s.id, { nombre: n }) }).catch(x => { di(String(x?.message || 'no se pudo guardar')) }) }
  // «Salir sin guardar»: el nuevo borra su copia; el que ya estaba guardado vuelve a como estaba.
  s.descarta = () => { s.cerrada = true
    return enCola(async () => { if (!ctx || !s.id || !s.tocada) return
      if (s.original) await guardarSimulacion(ctx, s.id, { estado: s.original }); else await borrarSimulacion(ctx, s.id)
      s.tocada = false; s.ultimo = ''; if (!s.original) s.id = null }) }
  // «Guardar»: lo último, con el nombre elegido.
  s.confirma = async (e, hazDatos, n) => { if (n && n !== s.nombre) await s.renombra(n)
    s.ultimo = ''; await s.guarda(e, hazDatos, true); s.cerrada = true }
  // Se ha borrado en «Mis replays» estando abierto: pasa a ser uno nuevo.
  s.olvida = () => { s.id = null; s.original = null; s.ultimo = '' }
  s.reabre = () => { s.cerrada = false }
  return s
}

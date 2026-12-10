// lib/senales/avisos.js — «🔔 Avisarme» de las señales de la Watchlist (§369). Lógica PURA.
//
// Una señal con avisar = true tiene UNA alerta en public.alertas (sin cambios en la base): ambito 'lista', ambito_id = la lista
// de la señal o '*' (todas tus listas), tipo 'condicion', regla { senal: id, nombre }, despues 'cada_vez'. La pestaña «Alertas» la
// enseña en «De listas y vistas»; se cambia o se quita desde la señal. El comprobador (scripts/alertas/comprobador.js) la mira una
// vez tras el cierre de Nueva York, con el mismo motor que los puntos (lib/senales/watchlist.js), y avisa de los valores en los que
// la señal EMPIEZA ese día (hace 0 velas, con la fecha de la vela de ese día). Cada aviso se apunta en su salto
// (detalle.avisos: [{ simbolo, clave: fecha, lista: 'senal' }]) para no repetirlo.

import { listaCorta } from '../alertas/notificacion'
export const LISTA_TODAS = '*'
export const alertaDeSenal = (s) => ({ ambito: 'lista', ambito_id: s.listas?.length ? String(s.listas[0]) : LISTA_TODAS, simbolo: null, tipo: 'condicion',
  despues: 'cada_vez', activa: s.activa !== false, regla: { senal: String(s.id), nombre: String(s.nombre || '').trim() } })
export const esDeLaSenal = (a, id) => a?.tipo === 'condicion' && a?.ambito === 'lista' && String(a?.regla?.senal) === String(id)

// Qué hacer con la alerta de una señal: { crear } | { cambiar: { id, cambios } } | { borrar: [ids] } | {} (nada).
export function planAviso(s, alertas = []) {
  const suyas = alertas.filter(a => esDeLaSenal(a, s.id))
  if (!s.avisar) return suyas.length ? { borrar: suyas.map(a => a.id) } : {}
  const quiero = alertaDeSenal(s)
  if (!suyas.length) return { crear: quiero }
  const [a, ...sobran] = suyas
  const cambios = {}
  for (const k of ['ambito_id', 'activa']) if (a[k] !== quiero[k]) cambios[k] = quiero[k]
  if (JSON.stringify(a.regla) !== JSON.stringify(quiero.regla)) cambios.regla = quiero.regla
  const r = {}
  if (Object.keys(cambios).length) r.cambiar = { id: a.id, cambios }
  if (sobran.length) r.borrar = sobran.map(x => x.id)
  return r
}

// Los valores que avisan hoy: los que EMPIEZAN hoy (hace 0, con la vela de hoy) y que no se avisaron ya con esa fecha.
// resultados: { símbolo: { hace, fecha, tipo } | null | { error } }; fecha: la de la última vela cerrada (del SPY); ya: Set de
// claves `${símbolo}|${fecha}|senal` (patrones.yaAvisados de los saltos de la alerta).
export function nuevosDeSenal(resultados, fecha, ya = new Set()) {
  return Object.entries(resultados || {})
    .filter(([s, r]) => r && !r.error && r.hace === 0 && r.fecha === fecha && !ya.has(`${s}|${fecha}|senal`))
    .map(([s]) => s).sort()
}
// §377: «Señal «X» · empieza hoy en FEIM» (con varios, «en 2: ALFA, EPSI»); simbolos = los valores (la notificación lleva a ellos).
export const fraseAvisoSenal = (nombre, grupo, simbolos) => ({
  titulo: `Señal «${nombre}» · empieza hoy en ${simbolos.length > 1 ? `${simbolos.length}: ` : ''}${listaCorta(simbolos)}`,
  texto: `${grupo === 'tus listas' ? 'En tus listas' : `En la lista ${grupo}`} · ${simbolos.join(', ')}`,
  simbolos: [...simbolos],
})

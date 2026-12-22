// lib/alertas/notificacion.js — a dónde lleva la notificación de Windows de las alertas (docs/builder.md §377).
// Cada aviso { titulo, texto, simbolos } se convierte en una notificación con:
//   · abre: lo que se abre al pulsarla. Un solo valor → la app con su gráfico (?valor=X); varios o ninguno → la pestaña «Alertas»
//     (?alertas=1), con lo que acaba de saltar arriba.
//   · botones: con varios valores, «Ver X» por cada uno (como mucho 3) y, si hay más, «Ver todos» (la pestaña «Alertas»).
// La app lee el enlace con destinoDeUrl y lo quita de la barra de direcciones. Funciones puras (sin Windows ni red).

export const BASE_APP = 'http://localhost:3000/'
export const MAX_BOTONES = 3
// §418: velas = '15m' | '1h' | '4h' (una alerta con velas de horas): el gráfico se abre con ellas.
export const urlValor = (s, velas = null) => `${BASE_APP}?valor=${encodeURIComponent(s)}${velas ? `&velas=${velas}` : ''}`
export const URL_ALERTAS = `${BASE_APP}?alertas=1`

const unicos = (xs) => [...new Set((xs || []).filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()))]

export function enlacesAviso(aviso) {
  const sims = unicos(aviso?.simbolos)
  if (sims.length === 1) return { abre: urlValor(sims[0], aviso?.velas), botones: [] }
  const botones = sims.slice(0, MAX_BOTONES).map(s => ({ texto: `Ver ${s}`, url: urlValor(s) }))
  if (sims.length > MAX_BOTONES) botones.push({ texto: 'Ver todos', url: URL_ALERTAS })
  return { abre: URL_ALERTAS, botones }
}

// Lo que se manda a notificacion.ps1: una notificación por aviso; si hay más de max, una sola que los resume.
export function paraNotificar(avisos, max = 3) {
  const lista = (avisos || []).filter(a => a && a.titulo)
  const finales = lista.length > max
    ? [{ titulo: `Han saltado ${lista.length} alertas`, texto: lista.slice(0, 4).map(a => a.titulo).join(' · ') + (lista.length > 4 ? ' …' : ''),
        simbolos: unicos(lista.flatMap(a => a.simbolos || [])) }]
    : lista
  return finales.map(a => ({ titulo: a.titulo, texto: a.texto || '', ...enlacesAviso(a) }))
}

// En la app: ?valor=X → { valor: 'X' }; ?alertas=1 → { alertas: true }; nada → null.
export function destinoDeUrl(search) {
  let p
  try { p = new URLSearchParams(search || '') } catch (_) { return null }
  const v = (p.get('valor') || '').trim()
  const velas = ['15m', '1h', '4h'].includes(p.get('velas')) ? { velas: p.get('velas') } : {}
  if (v && v.length <= 20 && /^[A-Za-z0-9^.=\-]+$/.test(v)) return { valor: v.toUpperCase(), ...velas }
  if (p.get('alertas')) return { alertas: true }
  return null
}

// Los valores de una lista, en una frase corta: «V, MA» · con más de 3, «V, MA, NVDA y 2 más».
export function listaCorta(sims, max = 3) {
  const s = unicos(sims)
  return s.length > max ? `${s.slice(0, max).join(', ')} y ${s.length - max} más` : s.join(', ')
}

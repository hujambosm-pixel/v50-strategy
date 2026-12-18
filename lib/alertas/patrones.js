// lib/alertas/patrones.js — §364: alertas de una LISTA de la Watchlist o una VISTA del screener con los patrones de «Oportunidades»
// (boceto bocetos/alertas-patrones.html, aceptado por Sergi el 09/12). Lógica PURA: el comprobador (scripts/alertas/comprobador.js)
// la usa tras el cierre, con las filas de oportunidadesDe (lib/screener/oportunidades.js) de cada valor.
//
// Una alerta «madre» (tipo 'patron', ambito 'lista' | 'vista', simbolo null) lleva en regla:
//   { setups: ['base','taza','bandera','retroceso','triangulo','estructura','plana','vcp','pivote'] (los que mira), listas: ['rompe','aPunto'] (de qué avisa), entradaAuto: true | false }
// Con la vista se aplican además sus filtros ⚙ de «Oportunidades» (vista.oportunidades; motivosFiltro).
// Cada día, al cierre:
//   · AVISO: las filas nuevas (que pasan) en un resumen. Una fila es «la misma» que otra del mismo valor si es el mismo patrón formado
//     (claveFila): la base por su techo, la taza por su borde, la bandera por su pico, el retroceso, el triángulo, el cambio de estructura, la base plana larga y el VCP por su vela de la señal (§382, §404, §406, §407, §409), el pivote por su día. Así no se repite cada día
//     mientras siga igual. Al pasar de «a punto» a «ha roto» vuelve a avisar (es otra cosa), salvo con «alertas en la entrada»: ahí
//     el aviso de que ha roto lo da su alerta «toca», y no se duplica.
//   · HIJAS (entradaAuto): una alerta «toca el precio» en la entrada de cada «a punto», al subir, una vez (con padre = la madre y
//     regla.clave = su clave). Si la entrada se mueve (la línea de la bandera baja cada día), se cambia su nivel. Si el patrón ya no
//     sale ese día (se deshizo), se quita la hija que aún no ha saltado.
// Ejemplo: ALFA, bandera con pico el 01/12 «a punto», orden 52,40 → aviso «ALFA a punto · Bandera alcista · orden 52,40» y una hija
// «toca 52,40». Al día siguiente la línea baja a 52,10: misma clave (pico del 01/12) → sin aviso; la hija pasa a 52,10.
import { SETUPS, motivosFiltro } from '../screener/oportunidades'
import { listaCorta } from './notificacion'

export const SETUPS_PATRON = Object.freeze(Object.keys(SETUPS))
export const LISTAS_PATRON = Object.freeze(['rompe', 'aPunto'])
const r2 = (x) => Math.round(x * 100) / 100
const fmt = (x, d = 2) => Number(x).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })

export function validaPatron(regla) {
  const r = regla || {}, e = []
  if (!Array.isArray(r.setups) || !r.setups.length || r.setups.some(s => !SETUPS_PATRON.includes(s))) e.push('Elige al menos un patrón (base, taza, bandera, retroceso, triángulo, estructura, base plana, VCP o pivote).')
  if (!Array.isArray(r.listas) || !r.listas.length || r.listas.some(s => !LISTAS_PATRON.includes(s))) e.push('Elige de qué avisa: «ha roto hoy», «se pone a punto» o las dos.')
  return e
}

export function claveFila(o) {
  if (o.setup === 'base') return `base|${r2(o.caja?.techo ?? o.entrada)}`
  if (o.setup === 'taza') return `taza|${o.taza?.fechaBorde || o.caja?.desde || ''}`
  if (o.setup === 'bandera') return `bandera|${o.bandera?.fechaPico || o.caja?.desde || ''}`
  if (o.setup === 'retroceso') return `retroceso|${o.retroceso?.fechaSenal || ''}`   // §382: una señal, una orden
  if (o.setup === 'estructura') return `estructura|${o.estructura?.fechaSenal || ''}`   // §406
  if (o.setup === 'plana') return `plana|${o.plana?.fechaSenal || ''}`   // §407
  if (o.setup === 'vcp') return `vcp|${o.vcp?.fechaSenal || ''}`   // §409
  if (o.setup === 'triangulo') return `triangulo|${o.triangulo?.fechaSenal || ''}`   // §404: igual (la orden baja: la hija cambia de nivel)
  return `${o.setup}|${o.ultima || ''}`
}

// Las filas de hoy que cuentan para esta alerta: de sus patrones y listas, no quitadas (riesgo < 3 %) y que pasan los filtros ⚙.
// filas: [{ ...fila de oportunidadesDe, simbolo, ultima }]; ctxDe(simbolo) → { mercado, frPct, dist52 }.
export function filasQueCuentan(filas, regla, filtrosOpor = null, ctxDe = () => ({})) {
  const r = regla || {}
  return (filas || []).filter(o => (r.setups || []).includes(o.setup) && !o.quitado && !motivosFiltro(o, filtrosOpor, ctxDe(o.simbolo)).length)
}

// Lo que avisa hoy: las que cuentan, de sus listas, que no se avisaron ya. ya = Set de `${simbolo}|${clave}|${lista}` (yaAvisados).
export function nuevosAvisos(cuentan, regla, ya = new Set()) {
  const vistos = new Set(), out = []
  for (const o of cuentan) {
    if (!(regla?.listas || []).includes(o.lista)) continue
    const base = `${o.simbolo}|${claveFila(o)}`, k = `${base}|${o.lista}`
    if (ya.has(k) || vistos.has(k)) continue
    if (o.lista === 'rompe' && regla?.entradaAuto && ya.has(`${base}|aPunto`)) continue   // lo avisa su alerta en la entrada
    vistos.add(k); out.push({ ...o, clave: claveFila(o) })
  }
  return out
}

export function textoAviso(o) {
  const v = o.vol?.ruptura != null ? ` (×${fmt(o.vol.ruptura, 1)})` : ''
  return o.lista === 'rompe' ? `${o.simbolo} ha roto · ${SETUPS[o.setup]}${v} · entrada ${fmt(o.entrada)}, stop ${fmt(o.stop)}`
    : `${o.simbolo} a punto · ${SETUPS[o.setup]} · orden ${fmt(o.entrada)}, stop ${fmt(o.stop)}`
}
// El aviso de la madre: { titulo, texto, simbolos }. §377: el título dice qué pasa y en qué valores («Empresas con poca deuda · 2 a punto:
// ALFA, BETA · 1 ha roto: GAMA»); simbolos = los valores del aviso (la notificación lleva a ellos).
export function fraseAvisos(nombre, avisos) {
  const de = (l) => avisos.filter(o => o.lista === l).map(o => o.simbolo)
  const partes = [['aPunto', 'a punto'], ['rompe', 'ha roto', 'han roto']].map(([l, uno, varios]) => { const s = de(l); return s.length ? `${s.length} ${s.length > 1 && varios ? varios : uno}: ${listaCorta(s)}` : null }).filter(Boolean)
  const otros = avisos.filter(o => o.lista !== 'aPunto' && o.lista !== 'rompe').map(o => o.simbolo)
  if (otros.length) partes.push(`${otros.length} ${otros.length === 1 ? 'nueva' : 'nuevas'}: ${listaCorta(otros)}`)
  return { titulo: `${nombre} · ${partes.join(' · ')}`, texto: avisos.map(textoAviso).join(' · '), simbolos: [...new Set(avisos.map(o => o.simbolo))] }
}

// §365: una alerta de lista o vista con «Caduca» se apaga pasada esa fecha (como las de un valor: «caduca» incluido), y sus
// alertas en la entrada que sigan encendidas se quitan. fecha = la de la última vela cerrada ('AAAA-MM-DD').
export function caducada(madre, fecha) { return !!(madre?.caduca && fecha && fecha > madre.caduca) }

// Las hijas: qué crear, qué cambiar y qué quitar. cuentan = las filas que cuentan hoy (todas sus listas); hijas = las alertas con
// padre = esta madre (con id, simbolo, regla { nivel, clave }, activa).
export function planHijas(madre, cuentan, hijas = []) {
  const crear = [], cambiar = [], quitar = []
  const vigentes = new Set(cuentan.map(o => `${o.simbolo}|${claveFila(o)}`))
  const deHija = new Map(hijas.map(h => [`${h.simbolo}|${h.regla?.clave}`, h]))
  // Dos patrones del mismo valor con la misma orden (p. ej. base y taza con el mismo techo): una sola alerta en ese precio.
  const enPrecio = new Set(hijas.filter(h => h.activa !== false).map(h => `${h.simbolo}|${r2(h.regla?.nivel ?? 0)}`))
  if (madre?.regla?.entradaAuto) for (const o of cuentan) {
    if (o.lista !== 'aPunto') continue
    const clave = claveFila(o), k = `${o.simbolo}|${clave}`, nivel = r2(o.entrada), h = deHija.get(k)
    if (!h && enPrecio.has(`${o.simbolo}|${nivel}`)) continue
    if (!h) { enPrecio.add(`${o.simbolo}|${nivel}`); crear.push({ simbolo: o.simbolo, tipo: 'toca', regla: { nivel, sentido: 'sube', clave }, despues: 'una_vez', padre: madre.id,
      nota: `Entrada de ${SETUPS[o.setup]} (stop ${fmt(o.stop)}, riesgo ${fmt(o.riesgo * 100, 1)} %)` }) }
    else if (h.activa !== false && Math.abs((h.regla?.nivel ?? 0) - nivel) > 1e-9) cambiar.push({ id: h.id, regla: { ...h.regla, nivel }, nota: `Entrada de ${SETUPS[o.setup]} (stop ${fmt(o.stop)}, riesgo ${fmt(o.riesgo * 100, 1)} %)` })
  }
  for (const h of hijas) if (h.activa !== false && !vigentes.has(`${h.simbolo}|${h.regla?.clave}`)) quitar.push(h.id)
  return { crear, cambiar, quitar }
}

// Lo ya avisado por una madre, de sus saltos (detalle.avisos: [{ simbolo, clave, lista }]).
export const yaAvisados = (saltos) => new Set((saltos || []).flatMap(s => (s?.detalle?.avisos || []).map(a => `${a.simbolo}|${a.clave}|${a.lista}`)))

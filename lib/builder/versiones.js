// lib/builder/versiones.js — el nombre de una estrategia con su versión («Mi regla · versión 2») y qué hace «Guardar» (docs/builder.md, §10 y §430). Puro.
// La versión se lee del nombre (sin sufijo, la 1). Desde §430, guardar un cambio escribe siempre sobre la misma estrategia; para conservar la de antes, «Duplicar».
import { valoresDe } from '../editor/definicion'

const RE = /^(.*?) · versión (\d+)$/

export function partesNombre(nombre) {
  const s = String(nombre || '').trim(), m = s.match(RE)
  return m ? { base: m[1], version: Number(m[2]) } : { base: s, version: 1 }
}
// Qué hace «Guardar» (lo mismo que guarda el editor de siempre, components/EditorPanel.js: la definición con su
// nombre y descripción y, en params, los valores de sus parámetros con la temporalidad).
//   fila: la de partida (con id si está guardada); est: { def, valores, nombre, descripcion } en pantalla; orig: el est de partida;
// Devuelve { metodo: 'ninguno' | 'POST' | 'PUT', cuerpo }.
// La definición solo cambia lo que ha cambiado: abierta y guardada sin tocar, es la misma, byte a byte (y no se escribe nada).
export function planGuardado({ fila, est, orig }) {
  const nombre = String(est.nombre || '').trim(), desc = String(est.descripcion || '').trim()
  let def = est.def
  if (def.nombre !== nombre) def = { ...def, nombre }
  if (desc && def.descripcion !== desc) def = { ...def, descripcion: desc }
  const cuerpo = { name: nombre, description: desc || null, definition: def, params: { ...valoresDe(def, est.valores), intervalo: est.valores?.intervalo === 'semanal' ? 'semanal' : 'diario' } }
  if (!fila?.id) return { metodo: 'POST', cuerpo: { ...cuerpo, years: fila?.years ?? 5, capital_ini: fila?.capital_ini ?? 10000, color: fila?.color || '#a78bfa' } }
  const igual = JSON.stringify(est.def) === JSON.stringify(orig.def) && JSON.stringify(est.valores) === JSON.stringify(orig.valores) && nombre === String(orig.nombre || '').trim() && desc === String(orig.descripcion || '').trim()
  return { metodo: igual ? 'ninguno' : 'PUT', cuerpo: { id: fila.id, ...cuerpo } }
}

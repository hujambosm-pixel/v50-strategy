// scripts/limpiaBackups.js — SE GUARDAN SOLO LAS ÚLTIMAS COPIAS de `npm run backup` (docs/builder.md §333). El 06/12 el disco C: se llenó
// con 380 copias (28 GB) en backups/. Tras una copia COMPLETA, scripts/backup.js llama a limpiaCopias: se quedan GUARDAR copias en total (la de
// ahora y las más recientes que están completas, con su _resumen.json sin errores); las demás carpetas datos_completos_<fecha-hora> se borran,
// también las copias a medias (no sirven para restaurar). Solo se tocan carpetas de backups/ con ese nombre exacto; nada más.
// `npm run backup -- --sin-limpiar`: no borra nada. Prueba: scripts/comprobaciones/limpia-backups.js (en comunes.sh).
const fs = require('fs')
const path = require('path')

const GUARDAR = 10
const RE_COPIA = /^datos_completos_\d{8}-\d{4,6}$/

function copiaCompleta(dir) {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(dir, '_resumen.json'), 'utf8'))
    return Array.isArray(r.tablas) && r.tablas.every(t => t.estado === 'ok' || t.estado === 'excluida') && (r.extras || []).every(e => e.estado === 'ok')
  } catch (_) { return false }
}
// Lo que se borraría: { borrar, quedan } (nombres de carpeta, de la más nueva a la más vieja). actual: la copia recién hecha (se queda siempre).
function copiasQueSobran(base, actual, guardar = GUARDAR) {
  const todas = fs.readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory() && RE_COPIA.test(d.name)).map(d => d.name).sort().reverse()
  const quedan = [], borrar = []
  for (const n of todas) {
    if (n === actual) quedan.push(n)
    else if (quedan.length < guardar && copiaCompleta(path.join(base, n))) quedan.push(n)
    else borrar.push(n)
  }
  return { borrar, quedan }
}
function limpiaCopias(base, actual, guardar = GUARDAR) {
  const { borrar, quedan } = copiasQueSobran(base, actual, guardar)
  for (const n of borrar) fs.rmSync(path.join(base, n), { recursive: true, force: true })
  return { borradas: borrar.length, quedan: quedan.length }
}

module.exports = { GUARDAR, RE_COPIA, copiaCompleta, copiasQueSobran, limpiaCopias }

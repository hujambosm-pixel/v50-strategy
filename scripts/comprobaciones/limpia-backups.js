// scripts/comprobaciones/limpia-backups.js — que `npm run backup` guarde solo las últimas copias (scripts/limpiaBackups.js, docs/builder.md
// §333). Con copias INVENTADAS en una carpeta temporal (nunca en backups/): 14 completas, 2 a medias (una sin _resumen.json y otra con un
// error) y otras carpetas y archivos que no se tocan. A MANO, guardando 10: la de ahora (la más nueva) + las 9 completas más recientes;
// se borran las 5 completas más viejas y las 2 a medias. Termina en 0 si todo va bien.
const fs = require('fs'), path = require('path'), os = require('os')
const L = require('../limpiaBackups')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'limpia-backups-'))
const copia = (n, resumen) => { const d = path.join(base, n); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x.json'), '{}'); if (resumen) fs.writeFileSync(path.join(d, '_resumen.json'), JSON.stringify(resumen)) }
const bien = { tablas: [{ tabla: 'a', estado: 'ok' }, { tabla: 'precios_diarios', estado: 'excluida' }], extras: [{ que: 'x', estado: 'ok' }] }
try {
  const nombres = []
  for (let k = 1; k <= 14; k++) { const n = `datos_completos_202612${String(k).padStart(2, '0')}-1200`; nombres.push(n); copia(n, bien) }
  copia('datos_completos_20261214-1300', null)                                                               // a medias: sin resumen
  copia('datos_completos_20261214-1400', { tablas: [{ tabla: 'a', estado: 'error' }], extras: [] })          // a medias: con un error
  copia('datos_completos_20261215-0900', bien)                                                               // la de ahora
  fs.mkdirSync(path.join(base, 'strategies')); fs.writeFileSync(path.join(base, 'reversion_x.sql'), 'x')
  fs.mkdirSync(path.join(base, 'datos_completos_raro'))                                                      // nombre que no es de copia
  const { borrar, quedan } = L.copiasQueSobran(base, 'datos_completos_20261215-0900')
  ok(quedan.length === 10 && quedan[0] === 'datos_completos_20261215-0900' && quedan[9] === 'datos_completos_20261206-1200', `quedan 10: la de ahora y las completas del 14 al 6 (${quedan[0]} … ${quedan[9]})`)
  ok(borrar.length === 7 && borrar.includes('datos_completos_20261214-1300') && borrar.includes('datos_completos_20261214-1400') && borrar.includes('datos_completos_20261201-1200'), `se borran 7: las 2 a medias y las 5 más viejas (${borrar.length})`)
  const r = L.limpiaCopias(base, 'datos_completos_20261215-0900')
  const hay = fs.readdirSync(base).sort()
  ok(r.borradas === 7 && r.quedan === 10 && hay.filter(n => L.RE_COPIA.test(n)).length === 10, `borradas 7, quedan 10 en disco`)
  ok(hay.includes('strategies') && hay.includes('reversion_x.sql') && hay.includes('datos_completos_raro'), 'lo que no es una copia (otras carpetas, archivos, nombres raros) no se toca')
  const r2 = L.limpiaCopias(base, 'datos_completos_20261215-0900')
  ok(r2.borradas === 0 && r2.quedan === 10, 'otra vez: no borra nada más')
  ok(L.GUARDAR === 10, 'se guardan 10')
} finally { fs.rmSync(base, { recursive: true, force: true }) }

console.log(fallos ? `limpia-backups: ${fallos} fallo(s)` : 'limpia-backups: todo bien')
process.exit(fallos ? 1 : 0)

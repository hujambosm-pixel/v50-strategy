// scripts/comprobaciones/venta-cumplida.js — §469: el motor no compra con la venta ya cumplida al cierre de la señal (su condición de venta, o el
// stop ya por encima del precio). Seis velas inventadas y cuentas a mano.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const { interpreta } = require(R + '/lib/editor/interprete.js')
  const v = (d, open, high, low, close) => ({ date: '2024-01-0' + d, open, high, low, close, volume: 1e6 })
  // El 2 cierra a la baja (98 < 100): la venta ya está cumplida. El 3 sube (99), el 4 sube (101), el 5 baja (100).
  const velas = [v(1, 100, 101, 99, 100), v(2, 99, 99, 97, 98), v(3, 97, 99.5, 96.5, 99), v(4, 100, 102, 99.5, 101), v(5, 101, 101.5, 99, 100), v(6, 99, 100, 98, 99.5)]
  const BAJA = { id: 's1', tipo: 'condicion', motivo: 'salida', precio: 'apertura', si: { c: 'cambioPrecio', p: { n: 1, lado: 'debajo' } } }
  const SMA2 = { id: 'n1', tipo: 'nivel', motivo: 'stop', de: [{ media: { tipo: 'SMA', periodo: 2 } }] }
  const def = (orden, salidas, stops = []) => ({ tipo: 'editor', formato: 1, motor: 1, nombre: 'x', parametros: { version: 1, lista: [], restricciones: [] }, entrada: { senal: { c: 'siempre', p: {} }, orden }, salidas, stops })
  const corre = (d, bars = velas, ctx = { desde: '2024-01-03' }) => interpreta(d, bars, {}, ctx)
  const ops = (r) => r.trades.map(t => `${+t.entryDate.slice(8)}@${t.entryPrice}→${+t.exitDate.slice(8)}@${t.exitPrice}`).join(' ')
  const es = (r, x, t) => ok(ops(r) === x, `${t}: ${ops(r) || '(nada)'}${ops(r) === x ? '' : ' · se esperaba ' + x}`)
  es(corre(def({ tipo: 'apertura' }, [BAJA])), '4@100→6@99', 'a la apertura: el 3 no compra (antes 97→97 el mismo día); compra el 4')
  es(corre(def({ tipo: 'cierre' }, [BAJA]), velas, { desde: '2024-01-02' }), '3@99→6@99', 'al cierre: el 2 no compra; compra al cierre del 3')
  // Stop en la SMA 2: el 2 vale 99, por encima del cierre (98) → no compra. El 3 vale 98,5 (< 99) → compra el 4 a 100 y el 6 vende a 98,5.
  es(corre(def({ tipo: 'apertura' }, [], [SMA2])), '4@100→6@98.5', 'stop ya por encima del precio: el 3 no compra; compra el 4')
  const hueco = velas.map(b => b.date === '2024-01-04' ? { ...b, open: 98, low: 97.5 } : b)
  ok(ops(corre(def({ tipo: 'apertura' }, [], [SMA2]), hueco)).startsWith('4@98→4@98'), 'un hueco que abre bajo el stop no se sabía la víspera: compra y vende el 4 a 98')
  es(corre(def({ tipo: 'stop', nivel: { campo: 'high', velas: 1 } }, [BAJA])), '3@99→6@99', 'orden en el máximo anterior: igual que siempre (compra el 3 a 99, dentro del día)')
  es(corre(def({ tipo: 'apertura' }, [BAJA]), velas, { entradasForzadas: new Set([2]) }), '3@97→3@97', 'la entrada forzada de las copias al azar no cambia')
  const s = corre(def({ tipo: 'apertura' }, [BAJA]), velas, { desde: '2024-01-02', senalCompra: true }).senalCompra
  ok(s[1] === false && s[2] === true, 'el aviso de compra («Para hoy», alertas, screener): el 2 no, el 3 sí')
  console.log(fallos ? `${fallos} fallos` : 'todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

// scripts/comprobaciones/orden-salida.js — §376: con una orden en un nivel (p. ej. el máximo de la vela de la señal), una salida por
// condición «a la apertura» decidida cuando aún no había posición no vende en la vela en que la orden compra.
// Casos calculados a mano con velas inventadas. Uso: node scripts/comprobaciones/orden-salida.js   (termina en 0 si todo bien)
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'MAL '} ${m}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const I = require(R + '/lib/editor/interprete.js')
  // Velas (apertura, máximo, mínimo, cierre). Del 01 al 05, todo a 10.
  //  06: 10 / 12 / 10 / 12   → SMA 5 = (10·4 + 12) / 5 = 10,4: cierre 12 > 10,4 → SEÑAL; orden en el máximo, 12.
  //  07: 11,5 / 11,8 / 11 / 11 → no llega a 12; «baja»: la orden pasa a 11,8. Cierre 11 < SMA 2 (12 + 11) / 2 = 11,5 → condición de
  //      venta CIERTA, pero no hay nada que vender.
  //  08: 11,2 / 12,5 / 11,1 / 12,4 → abre a 11,2 y sube: la orden COMPRA a 11,8 a mitad de sesión. Antes (fallo): vendía a la apertura
  //      11,2, antes de comprar. Ahora no. Al cierre: SMA 2 = (11 + 12,4) / 2 = 11,7 y cierre 12,4 → no vende.
  //  09: 12,5 / 13 / 12 / 12 → SMA 2 = (12,4 + 12) / 2 = 12,2; cierre 12 < 12,2 → vende a la apertura del 10.
  //  10: 11,9 / 12 / 11,5 / 11,8 → vende a 11,9.
  const v = (k, o, h, l, c) => ({ date: `2026-01-${String(k).padStart(2, '0')}`, open: o, high: h, low: l, close: c, volume: 1000 })
  const velas = [1, 2, 3, 4, 5].map(k => v(k, 10, 10, 10, 10)).concat([v(6, 10, 12, 10, 12), v(7, 11.5, 11.8, 11, 11), v(8, 11.2, 12.5, 11.1, 12.4), v(9, 12.5, 13, 12, 12), v(10, 11.9, 12, 11.5, 11.8)])
  const def = (orden) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'Prueba', stops: [],
    entrada: { senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 5, lado: 'encima' } }, orden },
    salidas: [{ tipo: 'condicion', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 2, lado: 'debajo' } }, precio: 'apertura', motivo: 'salida' }],
    parametros: { lista: [], version: 1, restricciones: [] } })
  const r = I.interpreta(def({ tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }), velas)
  const t = r.trades || []
  ok(t.length === 1, `una sola operación (antes había una que «entraba y salía» el 08): ${t.length}`)
  ok(t[0] && t[0].entryDate === '2026-01-08' && Math.abs(t[0].entryPrice - 11.8) < 1e-9, `compra el 08 a 11,8 (la orden bajó de 12 a 11,8): ${t[0]?.entryDate} a ${t[0]?.entryPrice}`)
  ok(t[0] && t[0].exitDate === '2026-01-10' && Math.abs(t[0].exitPrice - 11.9) < 1e-9, `vende el 10 a la apertura, 11,9 (la condición se cumple al cierre del 09): ${t[0]?.exitDate} a ${t[0]?.exitPrice}`)
  // Con la orden «a la apertura» nada cambia: señal el 06 → compra el 07 a 11,5; condición cierta al cierre del 07 → vende el 08 a 11,2.
  const a = I.interpreta(def({ tipo: 'apertura' }), velas).trades || []
  ok(a.length >= 1 && a[0].entryDate === '2026-01-07' && a[0].entryPrice === 11.5 && a[0].exitDate === '2026-01-08' && a[0].exitPrice === 11.2, `«a la apertura» como siempre: compra el 07 a 11,5 y vende el 08 a 11,2 (${a[0]?.entryDate} ${a[0]?.entryPrice} → ${a[0]?.exitDate} ${a[0]?.exitPrice})`)

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

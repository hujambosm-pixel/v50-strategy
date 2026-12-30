// scripts/comprobaciones/semanal-fiel.js — §489: con velas semanales, (1) una orden que el precio salta de un día para otro dentro de la
// semana se llena a la apertura del día que la salta, no a su nivel; (2) el momentum de «120 días» son 24 semanas y el máximo de 52
// semanas, 52 velas. Casos calculados a mano con velas inventadas. Uso: node scripts/comprobaciones/semanal-fiel.js (termina en 0 si todo bien)
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'MAL '} ${m}`); if (!c) fallos++ }
const dia = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const V = require(R + '/lib/velasSemanales.js'), I = require(R + '/lib/editor/interprete.js'), P = require(R + '/lib/prioridadCartera.js')
  const b = (date, o, h, l, c) => ({ date, open: o, high: h, low: l, close: c, volume: 1 })
  // Una semana: lunes 95/98/94/97, martes 97/98/96/96, miércoles abre en 104 (salta de 98 a 104), jueves 105/110/104/109, viernes abre en 90
  // (salta de 94, el mínimo de la semana, a 90) / 92 / 85 / 86.
  const L = '2026-01-05', sem = V.semanalesDesdeDiarias([b(L, 95, 98, 94, 97), b(dia(L, 1), 97, 98, 96, 96), b(dia(L, 2), 104, 106, 103, 105), b(dia(L, 3), 105, 110, 104, 109), b(dia(L, 4), 90, 92, 85, 86)])[0]
  ok(JSON.stringify(sem.saltos) === '{"sube":[[98,104,85]],"baja":[[94,90]]}', `saltos de la semana: ${JSON.stringify(sem.saltos)}`)
  for (const [n, e, q] of [[100, 104, 'en el hueco: a la apertura del miércoles'], [97, 97, 'antes del hueco: al nivel'], [98, 98, 'justo el máximo de antes: al nivel'], [104, 104, 'justo la apertura'], [108, 108, 'después del hueco: al nivel'], [90, 95, 'la semana abre ya por encima: a la apertura']])
    ok(V.precioAlSubir(sem, n) === e, `compra stop en ${n} → ${V.precioAlSubir(sem, n)} (${q})`)
  for (const [n, e, q] of [[92, 90, 'en el hueco: a la apertura del viernes'], [94, 94, 'justo el mínimo de antes'], [88, 88, 'después del hueco: al nivel'], [97, 95, 'la semana abre ya por debajo: a la apertura']])
    ok(V.precioAlBajar(sem, n) === e, `stop de venta en ${n} → ${V.precioAlBajar(sem, n)} (${q})`)
  ok(V.semanalesDesdeDiarias([b(L, 95, 98, 94, 97), b(dia(L, 1), 97, 99, 96, 98)])[0].saltos === undefined, 'sin huecos, la vela no lleva el campo')
  ok(V.precioAlSubir(b(L, 95, 110, 94, 97), 100) === 100 && V.precioAlBajar(b(L, 95, 110, 85, 97), 90) === 90, 'en diario, al nivel, como siempre')

  // El motor entero. Cinco semanas planas a 10; la 6ª cierra a 12 con máximo 12 (señal: sobre su SMA 5; la orden, en 12). La 7ª: lunes
  // 11/11,5/11/11,5 y martes abre en 13 → compra a 13 (antes, a 12); el 11 del lunes, anterior a la compra, no hace saltar el stop. Cierra a 13. Stop en el 10 % bajo la compra: 13 × 0,9 = 11,7. La 8ª: lunes
  // 13/13/12/12 y martes abre en 11 → vende a 11 (antes, a 11,7).
  const semana = (k) => dia('2026-01-05', 7 * k), dias = []
  for (let k = 0; k < 5; k++) dias.push(b(semana(k), 10, 10, 10, 10), b(dia(semana(k), 1), 10, 10, 10, 10))
  dias.push(b(semana(5), 10, 12, 10, 12), b(semana(6), 11, 11.5, 11, 11.5), b(dia(semana(6), 1), 13, 13, 13, 13), b(semana(7), 13, 13, 12, 12), b(dia(semana(7), 1), 11, 11, 10.5, 10.5))
  const def = { tipo: 'editor', motor: 1, formato: 1, nombre: 'Prueba', stops: [{ id: 's1', tipo: 'porcentaje', pct: 10, motivo: 'stop' }],
    entrada: { senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 5, lado: 'encima' } }, orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 } } }, salidas: [], parametros: { lista: [], version: 1, restricciones: [] } }
  const velas = V.semanalesDesdeDiarias(dias), t = I.interpreta(def, velas).trades[0], sin = I.interpreta(def, velas.map(({ saltos, ...x }) => x)).trades[0]
  ok(t?.entryPrice === 13 && t?.entryDate === semana(6), `la estrategia compra a 13, no a 12: ${t?.entryPrice} (${t?.entryDate})`)
  ok(t?.exitPrice === 11 && t?.exitDate === semana(7), `y su stop vende a 11, no a 11,7: ${t?.exitPrice} (${t?.exitDate})`)
  ok(sin?.entryPrice === 12, `sin los saltos (una vela diaria), a su nivel: ${sin?.entryPrice}`)

  // El momentum. 60 velas que cierran a 100, 101, 102… La compra es en la nº 50; decide la 49 (149). En semanal, 120 días = 24 velas:
  // 149 / 125 − 1 = 19,2 %. En diario, con momentum 24, lo mismo; con 120, no hay historia.
  const serie = (paso) => Array.from({ length: 60 }, (_, k) => b(dia('2024-01-01', k * paso), 100 + k, 100 + k, 100 + k, 100 + k))
  const pun = (xs, prioridad, momentumN) => { const c = { symbol: 'X', entryDate: xs[50].date }; P.creaPuntuador({ prioridad, momentumN, dataMap: { X: xs }, dateIdxMap: { X: Object.fromEntries(xs.map((x, k) => [x.date, k])) }, calculoPrioridad: 2 })(c); return c }
  const w = serie(7), d = serie(1)
  ok(Math.abs(pun(w, 'momentum', 120)._momRaw - 24 / 125) < 1e-12, `semanal, 120 días = 24 semanas: ${(pun(w, 'momentum', 120)._momRaw * 100).toFixed(1)} %`)
  ok(pun(d, 'momentum', 120)._psValid === false && Math.abs(pun(d, 'momentum', 24)._momRaw - 24 / 125) < 1e-12, 'diario, como siempre')
  // El máximo de 52 semanas: 60 velas, la 49 es la 50ª → aún no hay 52 semanas; con la compra en la 55 (decide la 54), sí.
  ok(pun(w, 'max52')._psValid === false, 'máximo de 52 semanas con 50 velas semanales: aún no vale')
  { const c = { symbol: 'X', entryDate: w[55].date }; P.creaPuntuador({ prioridad: 'max52', dataMap: { X: w }, dateIdxMap: { X: Object.fromEntries(w.map((x, k) => [x.date, k])) }, calculoPrioridad: 2 })(c); ok(c._psValid === true && c._proxRaw === 1, `con 55, vale: ${c._proxRaw}`) }
  ok(P.sonSemanales(w) && !P.sonSemanales(d) && !P.sonSemanales([]), 'reconoce las velas semanales')

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

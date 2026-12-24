// scripts/comprobaciones/ya-dentro.js — la estrategia empieza sin nada comprado (docs/builder.md §433). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const { calculaSenales } = require(R + '/lib/builder/senales.js')
  // Compra al cierre sobre su media de 3; vende al cerrar por debajo; a la apertura siguiente. 400 velas (una por día natural).
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } } }, stops: [],
    salidas: [{ id: 'media', tipo: 'condicion', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'debajo' } }, precio: 'apertura', motivo: 'media' }], parametros: { version: 1, lista: [] } }
  const serie = (cierre) => Array.from({ length: 400 }, (_, i) => { const c = cierre(i); return { date: new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10), open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 1000 } })
  const calc = (cierre) => { const velas = serie(cierre); return { velas, r: calculaSenales({ def: DEF, valores: {}, velas, desde: velas[300].date, hasta: velas[399].date }) } }
  const sube = calc(i => 100 + i)   // siempre sube: antes llegaba ya comprada y no salía ninguna compra
  ok(sube.r.compras.length === 1 && sube.r.compras[0].abierta && sube.r.compras[0].date === sube.velas[300].date && sube.r.compras[0].precio === 400 && !sube.r.avisos.length, `empieza sin nada: compra el primer día (${sube.r.compras[0]?.date} a ${sube.r.compras[0]?.precio})`)
  // Baja en las velas 295–304 y luego sube: el primer día no hay señal; el cierre vuelve sobre su media en la 306 y compra a la apertura de la 307.
  const espera = calc(i => i < 295 ? 100 + i : i < 305 ? 395 - 10 * (i - 294) : 295 + 10 * (i - 304))
  ok(espera.r.compras.length === 1 && espera.r.compras[0].date === espera.velas[306].date, `sin señal el primer día, espera a ella (${espera.r.compras[0]?.date})`)
  // Una señal DE UN MOMENTO (cruce) dada antes de empezar no vale: hay que esperar a la siguiente.
  const DEFC = { ...DEF, entrada: { ...DEF.entrada, senal: { c: 'cruza', de: DEF.entrada.senal } } }, v = serie(i => 100 + i)
  const cruce = calculaSenales({ def: DEFC, valores: {}, velas: v, desde: v[300].date, hasta: v[399].date })
  ok(cruce.compras.length === 0 && cruce.avisos.includes('La regla no compra ninguna vez en estas fechas.'), 'un cruce de antes de empezar no cuenta')
  // El mismo primer día en los planes y en el Backtesting: la misma función (preparaPeriodo) y el mismo intérprete.
  const { preparaPeriodo } = require(R + '/lib/fotoEstrategia.js'), pp = preparaPeriodo({ def: DEF, valores: {}, velasValor: sube.velas, desde: sube.velas[300].date, hasta: sube.velas[399].date, intervalo: 'diario' })
  ok(pp.reales.length === 1 && pp.reales[0].entryDate === sube.velas[300].date, 'en los planes, lo mismo')
  const baja = calc(i => 1000 - i)
  ok(baja.r.compras.length === 0 && baja.r.avisos.includes('La regla no compra ninguna vez en estas fechas.'), 'nunca compra: lo dice')
  console.log(fallos ? `ya-dentro: ${fallos} fallos` : 'ya-dentro: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.log('✗', e.stack || e); process.exit(1) })

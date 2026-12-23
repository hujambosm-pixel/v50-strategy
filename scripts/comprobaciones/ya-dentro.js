// scripts/comprobaciones/ya-dentro.js — «Señales en el gráfico»: el aviso de una compra hecha antes del periodo (docs/builder.md §431). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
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
  const sube = calc(i => 100 + i)   // siempre sube: compra en las velas previas y no vende
  ok(sube.r.compras.length === 0 && /ya había comprado antes de estas fechas, el \d\d\/\d\d\/2020 a [\d,]+, y no ha vendido todavía/.test(sube.r.avisos.join(' ')), `sin vender en todo el periodo: ${sube.r.avisos[0]}`)
  const larga = calc(i => i < 380 ? 100 + i : i < 385 ? 480 - 10 * (i - 380) : 440 + (i - 385))   // baja en la vela 380: vende y vuelve a comprar
  ok(larga.r.compras.length >= 1 && larga.r.avisos.some(a => a.includes(`no vendió hasta el ${larga.velas[382].date.split('-').reverse().join('/')}`) || a.includes(`no vendió hasta el ${larga.velas[381].date.split('-').reverse().join('/')}`)), `tapa 80 días: ${larga.r.avisos[0]}`)
  const corta = calc(i => i < 310 ? 100 + i : i < 315 ? 410 - 10 * (i - 310) : 370 + (i - 315))
  ok(corta.r.compras.length >= 1 && !corta.r.avisos.some(a => a.includes('ya había comprado')), 'tapa 10 días: sin aviso')
  const baja = calc(i => 1000 - i)
  ok(baja.r.compras.length === 0 && baja.r.avisos.includes('La regla no compra ninguna vez en estas fechas.'), 'nunca compra: lo dice')
  console.log(fallos ? `ya-dentro: ${fallos} fallos` : 'ya-dentro: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.log('✗', e.stack || e); process.exit(1) })

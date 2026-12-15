// scripts/comprobaciones/patrones-grafico.js — §384: el indicador «Patrones» del gráfico (lib/patronesGrafico.js y su enganche en
// components/CandleChart.js). 1) Con el ejemplo de libro de cada patrón de la galería: dibuja su ▲ el día de la ruptura y la víspera su
// «a punto». 2) NO mira el futuro: lo dibujado con las velas hasta un día es lo mismo que con todas, para los patrones de hasta ese día.
// 3) Con precios reales (TGT y CRL): sale el ▲ «Retroceso» en su día. 4) El catálogo y la ventana lo tienen.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const PG = require(R + '/lib/patronesGrafico.js'), G = require(R + '/lib/screener/galeria.js'), I = require(R + '/lib/indicadores.js'), IV = require(R + '/lib/indicadoresVentana.js')
  // 1 · Libro
  for (const p of PG.PATRONES_GRAFICO) {
    const e = G.ejemploDe(p, 'si'), dia = e.velas[e.dia].date
    const hoy = PG.patronesDelGrafico(e.velas.slice(0, e.dia + 1), {})
    ok(hoy.marcas.some(m => m.time === dia && m.shape === 'arrowUp' && m.text === PG.CORTOS_PATRON[p]), `${p} · de libro: ▲ «${PG.CORTOS_PATRON[p]}» el día de la ruptura (${dia})`)
    ok(p === 'pivote' || hoy.segmentos.some(s => s.color === PG.COLORES_PATRON[p]), `${p} · se dibuja su forma`)
    if (G.PATRONES[p].conVispera) { const ant = PG.patronesDelGrafico(e.velas.slice(0, e.dia), {})
      ok(ant.marcas.some(m => m.time === e.velas[e.dia - 1].date && m.shape === 'circle' && m.text === `${PG.CORTOS_PATRON[p]} a punto`), `${p} · la víspera: ○ «a punto» con su orden`) }
    const sin = PG.patronesDelGrafico(e.velas.slice(0, e.dia + 1), { [p]: false })
    ok(!sin.marcas.some(m => m.text.startsWith(PG.CORTOS_PATRON[p])), `${p} · apagado en el indicador, no sale`)
  }
  ok(PG.patronesDelGrafico(G.ejemploDe('base', 'si').velas, { entradaStop: false }).segmentos.every(s => s.color !== '#3fb950'), 'sin «entrada y stop», no hay rayas verdes ni rojas')
  ok(PG.PATRONES_GRAFICO.every(p => PG.patronesDelGrafico(G.ejemploDe(p, 'si').velas, {}).segmentos.every(s => s.desde < s.hasta)), 'todas las rayas van de una fecha a otra posterior')
  // 2 · Sin futuro, y 3 · reales
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const [s, fecha] of [['TGT', '2026-03-25'], ['CRL', '2026-09-23']]) {
    const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '2022-01-01' order by fecha`)
    const k = v.findIndex(b => b.date === fecha)
    const todo = PG.patronesDelGrafico(v, { ultimos: 200 }), hasta = PG.patronesDelGrafico(v.slice(0, k + 1), { ultimos: 200 })
    ok(hasta.marcas.some(m => m.time === fecha && m.text === 'Retroceso') && todo.marcas.some(m => m.time === fecha && m.text === 'Retroceso'), `${s} ${fecha}: ▲ «Retroceso» ese día (con las velas hasta ese día y con todas)`)
    const flechas = (x) => x.marcas.filter(m => m.shape === 'arrowUp' && m.time <= fecha).map(m => m.time + m.text).join()
    ok(flechas(todo) === flechas(hasta), `${s}: las ▲ hasta el ${fecha} son las mismas con o sin las velas de después (no mira el futuro)`)
  }
  // 4 · Catálogo y ventana
  const ind = I.nuevoIndicador('patrones')
  ok(ind && ind.base === true && ind.retroceso === true && ind.ultimos === 30 && I.rotuloIndicador(ind) === 'Patrones · todos' && I.validaIndicador(ind) === null, 'catálogo: «Patrones», todos encendidos, 30 los más recientes')
  ok(IV.listaIndicadores('todos', 'bandera').includes('patrones') && IV.listaIndicadores('precio', '').includes('patrones'), 'la ventana lo encuentra («bandera») y va sobre el precio')
  // §400 · En el gráfico SEMANAL: se buscan en las diarias y se dibujan en su semana (la del lunes).
  {
    const { semanalesDesdeDiarias, lunesDeSemana } = require(R + '/lib/velasSemanales.js')
    const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = 'TGT' and fecha >= '2022-01-01' order by fecha`)
    const w = semanalesDesdeDiarias(v), lun = lunesDeSemana('2026-03-25'), hay = new Set(w.map(b => b.date))
    const ps = PG.patronesDelGraficoSemanal(w, v, { ultimos: 200 })
    ok(lun === '2026-03-23' && ps.marcas.some(m => m.time === lun && m.text === 'Retroceso'), `§400: TGT semanal: ▲ «Retroceso» en la semana del ${lun} (rompió el miércoles 25/03)`)
    ok(ps.marcas.every(m => hay.has(m.time)) && ps.segmentos.every(x => x.desde < x.hasta && hay.has(x.desde) && hay.has(x.hasta)), '§400: todas las marcas y rayas caen en semanas del gráfico, de una semana a otra posterior')
    const wc = w.filter(b => b.date <= lun), pc = PG.patronesDelGraficoSemanal(wc, v, { ultimos: 200 })
    const fl = (x) => x.marcas.filter(m => m.shape === 'arrowUp').map(m => m.time + m.text).join()
    ok(fl(pc) !== '' && fl(pc) === fl({ marcas: ps.marcas.filter(m => m.time <= lun) }), '§400: con el gráfico cortado en esa semana, las ▲ hasta ahí son las mismas (las diarias de después no cuentan)')
    ok(PG.patronesDelGraficoSemanal(w, null).marcas.length === 0 && PG.patronesDelGraficoSemanal([], v).segmentos.length === 0, '§400: sin diarias o sin semanas, nada')
    ok(PG.patronesDeRegla({ entrada: { senal: { todas: [{ c: 'precioVsMedia' }, { c: 'rompeRetroceso', p: {} }, { c: 'baseAjustada' }] } } }).join() === 'base ajustada,rompe el retroceso' && PG.patronesDeRegla({ entrada: { senal: { c: 'precioVsMedia' } } }).length === 0, '§400: patronesDeRegla dice qué patrones usa la regla')
  }
  console.log(fallos ? `patrones-grafico: ${fallos} fallo(s)` : 'patrones-grafico: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

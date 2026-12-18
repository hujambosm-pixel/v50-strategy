// scripts/comprobaciones/galeria-setups.js — §358: la «📚 Galería» de «Oportunidades» (lib/screener/galeria.js y components/ScreenerGaleria.js).
// 1) Los EJEMPLOS DE LIBRO (velas inventadas, siempre las mismas) los ve la regla de la app el día que toca: base y taza «A punto» la víspera
//    y «Han roto hoy» el día de la ruptura; pivote el día de la noticia; y los «No debe salir» no salen ni la víspera ni ese día.
// 2) Los CASOS REALES de la galería (precios de la base local) salen, o no, en su día. 3) La pantalla se pinta con cada ejemplo.
// Si un día se cambia una regla y deja de ver su ejemplo, sale aquí en rojo. Termina en 0 si todo va bien.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const pc = (x) => (x * 100).toFixed(1) + ' %'

;(async () => {
  await C0.prepara(); C0.registra(R)
  const G = require(R + '/lib/screener/galeria.js')
  const React = require('react'), { renderToString } = require('react-dom/server')
  const Gal = require(R + '/components/ScreenerGaleria.js').default
  const SO = require(R + '/components/ScreenerOportunidades.js')

  // ── 1 · Ejemplos de libro ──
  for (const p of Object.keys(G.PATRONES)) {
    const si = G.ejemploDe(p, 'si'), no = G.ejemploDe(p, 'no'), r = si.dia
    const hoy = G.loQueVeLaRegla(si.velas, r, p), rompe = hoy.find(o => o.lista === 'rompe')
    ok(!!rompe && !rompe.quitado, `${p} · de libro: el día ${r} «Han roto hoy» (entrada ${rompe?.entrada}, stop ${rompe?.stop}, riesgo ${rompe ? pc(rompe.riesgo) : '—'})`)
    if (G.PATRONES[p].conVispera) {
      const ant = G.loQueVeLaRegla(si.velas, r - 1, p)
      ok(ant.some(o => o.lista === 'aPunto' && !o.quitado) && !ant.some(o => o.lista === 'rompe'), `${p} · de libro: la víspera «A punto» (orden ${ant[0]?.entrada})`)
      if (p === 'vcp') ok(ant[0] && rompe && ant[0].vcp.fechaSenal === rompe.vcp.fechaSenal && ant[0].entrada === rompe.entrada && ant[0].stop === rompe.stop && ant[0].vcp.pivote === rompe.vcp.pivote, `${p} · la orden de la víspera es la que salta (señal ${ant[0]?.vcp.fechaSenal}, orden ${ant[0]?.entrada}, stop ${ant[0]?.stop})`)   // §409
      else if (p === 'plana') ok(ant[0] && rompe && ant[0].plana.fechaSenal === rompe.plana.fechaSenal && ant[0].entrada === rompe.entrada && ant[0].stop === rompe.stop && ant[0].caja.techo === rompe.caja.techo, `${p} · la orden de la víspera (ya bajada) es la que salta (señal ${ant[0]?.plana.fechaSenal}, orden ${ant[0]?.entrada}, stop ${ant[0]?.stop})`)   // §407
      else if (p === 'estructura') ok(ant[0] && rompe && ant[0].estructura.fechaSenal === rompe.estructura.fechaSenal && ant[0].entrada === rompe.entrada && ant[0].stop === rompe.stop, `${p} · la orden de la víspera (ya bajada) es la que salta (señal ${ant[0]?.estructura.fechaSenal}, orden ${ant[0]?.entrada}, stop ${ant[0]?.stop})`)   // §406
      else if (p === 'triangulo') ok(ant[0] && rompe && ant[0].triangulo.fechaSenal === rompe.triangulo.fechaSenal && ant[0].entrada === rompe.entrada && ant[0].stop === rompe.stop, `${p} · la orden de la víspera (ya bajada) es la que salta (señal ${ant[0]?.triangulo.fechaSenal}, orden ${ant[0]?.entrada}, stop ${ant[0]?.stop})`)   // §404: sin caja
      else if (p === 'retroceso') ok(ant[0] && rompe && ant[0].retroceso.fechaSenal === rompe.retroceso.fechaSenal && ant[0].entrada === rompe.entrada && ant[0].stop === rompe.stop, `${p} · la orden de la víspera es la que salta (señal ${ant[0]?.retroceso.fechaSenal}, orden ${ant[0]?.entrada}, stop ${ant[0]?.stop})`)   // §382: sin caja
      else ok(ant[0] && rompe && ant[0].caja.techo === rompe.caja.techo && ant[0].caja.suelo === rompe.caja.suelo, `${p} · la caja de la víspera es la que rompe (${ant[0]?.caja.suelo}–${ant[0]?.caja.techo})`)
    }
    ok(G.loQueVeLaRegla(no.velas, r, p).length === 0 && (!G.PATRONES[p].conVispera || G.loQueVeLaRegla(no.velas, r - 1, p).length === 0), `${p} · «No debe salir»: la regla no lo marca ni la víspera ni ese día`)
    ok(JSON.stringify(G.ejemploDe(p, 'si').velas) === JSON.stringify(si.velas) && si.velas.every((b, i) => b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close) && (!i || b.date > si.velas[i - 1].date)),
      `${p} · las velas inventadas son siempre las mismas y tienen sentido (máximo arriba, mínimo abajo, fechas seguidas)`)
  }
  // Lo que se dice en los «no»: base más del 8 % de ancho; taza más del 45 % de caída; pivote menos de ×2,5 de volumen; bandera que devuelve más de la mitad del mástil (§359).
  { const v = G.ejemploDe('base', 'no').velas, r = G.ejemploDe('base', 'no').dia, w = v.slice(r - 5, r), hi = Math.max(...w.map(b => b.high)), lo = Math.min(...w.map(b => b.low))
    ok((hi - lo) / hi > 0.08, `base «no»: ni las 5 últimas velas caben en un 8 % (${pc((hi - lo) / hi)})`) }
  { const v = G.ejemploDe('taza', 'no').velas, lo = Math.min(...v.map(b => b.low)), hi = Math.max(...v.slice(100, 140).map(b => b.high))
    ok(1 - lo / hi > 0.45, `taza «no»: cae más del 45 % (${pc(1 - lo / hi)})`) }
  { const e = G.ejemploDe('pivote', 'no'), x = require(R + '/components/ScreenerGaleria.js').huecoYVolumen(e.velas, e.dia)
    ok(x.hueco >= 0.03 && x.volRel < 2.5, `pivote «no»: hueco ${pc(x.hueco)} pero volumen ×${x.volRel.toFixed(2)} < ×2,5`) }
  { const e = G.ejemploDe('bandera', 'no'), v = e.velas, pico = Math.max(...v.slice(90, 102).map(b => b.high)), arr = Math.min(...v.slice(86, 101).map(b => b.low)), lo = Math.min(...v.slice(102, e.dia).map(b => b.low))
    ok((pico - lo) / (pico - arr) > 0.5, `bandera «no»: la pausa devuelve más de la mitad del mástil (${pc((pico - lo) / (pico - arr))})`) }
  { const e = G.ejemploDe('retroceso', 'no'), v = e.velas, t = e.dia - 1, I = require(R + '/lib/condiciones/indicadores.js'), N = require(R + '/lib/condiciones/retroceso.js'), e50 = I.media(v, 'EMA', 50)[t]
    const hi = v.map(b => b.high), ln = N.lineaDesde(hi, 294, t)   // §382: Q = la vela 294 (el máximo más bajo del rebote)
    ok(v[t].close > v[t].open && ln && v[t].close > ln.fin && ln.fin < e50, `retroceso «no»: la vela ${t} es verde y cierra sobre la línea (${ln?.fin.toFixed(2)}), pero la línea está bajo la EMA 50 (${e50.toFixed(2)})`) }

  // ── 2 · Casos reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  const velasDe = {}, SG0 = require(R + '/components/ScreenerGaleria.js')
  for (const p of Object.keys(G.CASOS_REALES)) for (const c of G.CASOS_REALES[p]) {
    // §409: como la galería, un caso antiguo con sus velas desde 3 años antes (desdeCaso); los demás, desde 2024
    const dc = SG0.desdeCaso(c.fecha), kv = c.simbolo + '|' + (dc || '')
    if (!velasDe[kv]) velasDe[kv] = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${c.simbolo}' and fecha >= '${dc || '2024-01-01'}' order by fecha`)
    const x = G.casoReal(velasDe[kv], c.fecha, p)
    const sale = x.filas.some(o => o.lista === 'rompe')
    ok(x.t >= 0 && sale === c.sale, `${p} · ${c.simbolo} ${c.fecha}: ${c.sale ? 'sale' : 'no sale'} (${x.t < 0 ? 'sin vela ese día' : sale ? 'la regla lo marca' : 'la regla no lo marca'})`)
    ok(c.sale || (typeof c.porQue === 'string' && c.porQue.length > 10), `${p} · ${c.simbolo} ${c.fecha}: ${c.sale ? 'debe salir' : 'dice por qué no sale'}`)
  }

  // ── 3 · La pantalla ──
  const props = (inicial) => ({ velasDe: (s, d) => velasDe[s + '|' + (d || '')] ? { velas: velasDe[s + '|' + (d || '')] } : { cargando: true }, GraficoAnotado: SO.GraficoAnotado, porQueSale: SO.porQueSale, celdaVolumen: SO.celdaVolumen, inicial })
  const pinta = (inicial) => renderToString(React.createElement(Gal, props(inicial)))
  const h1 = pinta(null)
  ok(h1.includes('data-galeria-patron="base"') && h1.includes('data-veredicto="bien"') && (h1.match(/data-llegara/g) || []).length === 3 && (h1.match(/data-patron=/g) || []).length === 9,
    'galería: empieza en la base de libro, veredicto bien, 9 patrones y 3 «llegará» (§359 bandera, §382 retroceso, §404 triángulo, §406 estructura, §407 base plana, §409 VCP y fuera la base semanal)')
  ok(h1.includes('La regla de la app lo marca ese día') && h1.includes('Han roto hoy') && h1.includes('Entrada') && h1.includes('Stop'), 'base de libro: «lo marca ese día como Han roto hoy», con entrada y stop')
  for (const p of Object.keys(G.PATRONES)) for (const caso of ['si', 'no']) for (const dia of G.PATRONES[p].conVispera ? ['antes', 'rompe'] : ['rompe']) {
    const h = pinta({ patron: p, caso, dia })
    ok(h.includes('data-veredicto="bien"') && (caso === 'si' ? h.includes('Por qué sale') : h.includes('Por qué no sale') && h.includes(G.PATRONES[p].no.slice(0, 30))), `pantalla · ${p} de libro, ${caso === 'si' ? 'debe salir' : 'no debe salir'}, ${dia === 'antes' ? 'víspera' : 'el día'}: veredicto bien`)
  }
  for (const p of Object.keys(G.CASOS_REALES)) G.CASOS_REALES[p].forEach((c, i) => {
    const h = pinta({ patron: p, ejemplo: i })
    ok(h.includes('data-veredicto="bien"'), `pantalla · ${p} ${c.simbolo} ${c.fecha}: veredicto bien`)
  })
  ok(pinta({ patron: 'pivote', ejemplo: 0 }).includes('Ese día: hueco de'), 'pivote real: dice el hueco y el volumen de ese día')

  console.log(fallos ? `galeria-setups: ${fallos} FALLOS` : 'galeria-setups: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

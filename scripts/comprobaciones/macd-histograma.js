// scripts/comprobaciones/macd-histograma.js — P3 (docs/builder.md §299): el histograma del MACD (verde/rojo, fuerte/débil, crece/decrece)
// y la línea del MACD que sube, baja o gira. Cuentas a mano con velas inventadas, el catálogo, la frase, el dibujo y una estrategia.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), Df = require(R + '/lib/editor/definicion.js'), I = require(R + '/lib/editor/interprete.js')
  const F = require(R + '/lib/builder/fichas.js'), T = require(R + '/lib/builder/tarjetas.js'), S = require(R + '/lib/builder/senales.js')

  // ── 1 · A mano: cierres 10, 11, 13, 12, 12,5, 14 con MACD (1, 2, 2) ──
  // EMA 1 = el cierre; EMA 2 (k = 2/3, empieza con la media de 10 y 11 = 10,5): 12,1667 · 12,0556 · 12,3519 · 13,4506.
  // Línea (cierre − EMA 2): 0,5 · 0,8333 · −0,0556 · 0,1481 · 0,5494. Señal (EMA 2 de la línea, empieza con (0,5 + 0,8333) / 2 = 0,6667):
  // 0,1852 · 0,1605 · 0,4198. Histograma: 0,1667 · −0,2407 · −0,0123 · 0,1296.
  //   vela 3: −0,2407 < 0 y baja → rojo fuerte · vela 4: −0,0123 < 0 y sube → rojo débil · vela 5: 0,1296 > 0 y sube → verde fuerte.
  //   Línea: sube (0,8333 > 0,5), baja, sube, sube → gira al alza en la vela 4.
  const cs = [10, 11, 13, 12, 12.5, 14]
  const velas = cs.map((c, i) => ({ date: `2024-01-0${i + 1}`, open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 1e6 }))
  const H = (estado) => K.macdHistograma.serie(velas, { rapida: 1, lenta: 2, senal: 2, estado })
  const fila = (xs) => xs.map(x => x == null ? '·' : x ? 'S' : 'n').join('')
  ok(fila(H('rojoFuerte')) === '···Snn', `rojo fuerte solo en la vela 3 (${fila(H('rojoFuerte'))})`)
  ok(fila(H('rojoDebil')) === '···nSn', `rojo débil solo en la vela 4 (${fila(H('rojoDebil'))})`)
  ok(fila(H('verdeFuerte')) === '···nnS', `verde fuerte solo en la vela 5 (${fila(H('verdeFuerte'))})`)
  ok(fila(H('verdeDebil')) === '···nnn', `verde débil en ninguna (${fila(H('verdeDebil'))})`)
  ok(fila(H('crece')) === '···nSS' && fila(H('decrece')) === '···Snn', `crece en las velas 4 y 5; decrece en la 3 (${fila(H('crece'))} / ${fila(H('decrece'))})`)
  const L = (lado) => K.macdPendiente.serie(velas, { rapida: 1, lenta: 2, lado })
  ok(fila(L('encima')) === '··SnSS' && fila(L('debajo')) === '··nSnn', `la línea sube, baja, sube, sube (${fila(L('encima'))})`)

  // ── 2 · Catálogo, validación y frases ──
  ok(!!Df.CONDICIONES_EDITOR.macdHistograma && !!Df.CONDICIONES_EDITOR.macdPendiente, 'las dos están en el catálogo del creador')
  ok(K.macdHistograma.valida({ rapida: 26, lenta: 12, senal: 9, estado: 'crece' }).length > 0 && K.macdHistograma.valida({ rapida: 12, lenta: 26, senal: 9, estado: 'crece' }).length === 0, 'la rápida tiene que ser más corta que la lenta')
  ok(K.macdHistograma.valida({ rapida: 12, lenta: 26, senal: 9, estado: 'otro' }).length > 0, 'un estado que no existe no vale')
  const fr = Df.fraseCond({ c: 'macdHistograma', p: { rapida: 12, lenta: 26, senal: 9, estado: 'verdeDebil' } }, {})
  ok(/histograma del MACD \(12, 26, 9\) está verde débil/.test(fr), `frase: «${fr}»`)
  const gira = { c: 'cruza', de: { c: 'macdPendiente', p: { rapida: 12, lenta: 26, lado: 'encima' } } }
  ok(!!T.filaDe(gira) && T.filaDe(gira).env === 'cruza', '«La línea del MACD gira» = la línea sube, con «cruza»')
  const cat = F.CATALOGO || F.catalogo || null
  if (cat) ok(['macdHistograma', 'macdPendiente', 'macdGira'].every(k => cat.some(x => x.clave === k)), 'en la lista del catálogo: histograma, sube o baja, gira')
  const ind = S.indicadoresDe({ entrada: { senal: { c: 'macdHistograma', p: { rapida: 12, lenta: 26, senal: 9, estado: 'verdeFuerte' } } }, stops: [], salidas: [] }, {})
  ok(JSON.stringify(ind).includes('"macd"'), 'se dibuja el panel del MACD (con su histograma)')

  // ── 3 · En una estrategia: compra con el histograma verde fuerte y vende con el rojo fuerte (intérprete) ──
  let x = 100, s0 = 3; const rnd = () => { s0 = (s0 * 1103515245 + 12345) % 2147483648; return s0 / 2147483648 }
  const vs = []
  for (let i = 0; i < 600; i++) { const ab = x, ci = ab * (1 + Math.sin(i / 25) * 0.01 + (rnd() - 0.5) * 0.02); vs.push({ date: new Date(Date.UTC(2015, 0, 1) + i * 86400000).toISOString().slice(0, 10), open: ab, high: Math.max(ab, ci) * 1.005, low: Math.min(ab, ci) * 0.995, close: ci, volume: 1e6 }); x = ci }
  const P = require(R + '/lib/builder/plantillas.js'), base = P.VACIA()
  const def = { ...base, entrada: { ...base.entrada, senal: { c: 'macdHistograma', p: { rapida: 12, lenta: 26, senal: 9, estado: 'verdeFuerte' } } },
    salidas: [{ tipo: 'condicion', si: { c: 'macdHistograma', p: { rapida: 12, lenta: 26, senal: 9, estado: 'rojoFuerte' } }, precio: 'apertura', motivo: 'senal' }] }
  const errs = Df.validaDefinicion(def)
  let ops = null, error = null
  try { const r = I.interpreta(def, vs, {}); ops = r.trades || r.operaciones || r } catch (e) { error = e.message }
  const hv = K.macdHistograma.serie(vs, { rapida: 12, lenta: 26, senal: 9, estado: 'verdeFuerte' }), hr = K.macdHistograma.serie(vs, { rapida: 12, lenta: 26, senal: 9, estado: 'rojoFuerte' })
  const idx = Object.fromEntries(vs.map((v, i) => [v.date, i]))
  const bien = ops && ops.length > 3 && ops.every(t => hv[idx[t.entryDate] - 1] === true && (t.exitDate === vs.at(-1).date || hr[idx[t.exitDate] - 1] === true))
  ok(!errs.length && !error && bien, error || errs.join(' | ') || `${ops?.length} operaciones: cada compra, la vela después de un verde fuerte; cada venta, la vela después de un rojo fuerte`)

  console.log(`macd-histograma: ${fallos ? fallos + ' FALLOS' : 'todas bien'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.stack); process.exit(1) })

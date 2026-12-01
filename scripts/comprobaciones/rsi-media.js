// scripts/comprobaciones/rsi-media.js — P2 (docs/builder.md §300): el RSI frente a su media (y su cruce) y «a punto de cruzar su media»
// (pre-cruce). Cuentas a mano con velas inventadas, catálogo, frases, dibujo y una estrategia en el intérprete.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), Ix = require(R + '/lib/condiciones/indicadores.js'), Df = require(R + '/lib/editor/definicion.js')
  const F = require(R + '/lib/builder/fichas.js'), S = require(R + '/lib/builder/senales.js'), G = require(R + '/lib/indicadoresGrafico.js')
  const I = require(R + '/lib/editor/interprete.js'), P = require(R + '/lib/builder/plantillas.js')

  // ── 1 · A mano. Cierres 10 · 11 · 10,5 · 11,5 · 11 · 12 · 11,8 · 12 · 11,9 · 11,95; RSI de 2 velas (Wilder):
  //   vela 2: ganancia media (1 + 0) / 2 = 0,5, pérdida (0 + 0,5) / 2 = 0,25 → RS 2 → RSI 66,667
  //   vela 3: 0,75 / 0,125 → 85,714 · vela 4: 0,375 / 0,3125 → 54,545 · vela 5: 0,6875 / 0,15625 → 81,481
  //   vela 6: 0,34375 / 0,178125 → 65,868 · vela 7: 0,271875 / 0,0890625 → 75,325 · vela 8: 0,1359375 / 0,09453125 → 58,983
  //   vela 9: 0,09296875 / 0,047265625 → 66,295
  const cs = [10, 11, 10.5, 11.5, 11, 12, 11.8, 12, 11.9, 11.95]
  const velas = cs.map((c, i) => ({ date: `2024-01-${String(i + 1).padStart(2, '0')}`, open: c, high: c + 0.1, low: c - 0.1, close: c, volume: 1e6 }))
  const r = Ix.rsi(velas, 2).map(x => x == null ? null : +x.toFixed(3))
  ok(JSON.stringify(r.slice(2)) === JSON.stringify([66.667, 85.714, 54.545, 81.481, 65.868, 75.325, 58.983, 66.295]), `el RSI de 2 velas, como a mano (${r.slice(2).join(' · ')})`)
  // Media de 2 velas del RSI: vela 3 (66,667 + 85,714) / 2 = 76,190 · vela 4 70,130 · vela 5 68,013 · vela 6 73,675 · vela 7 70,596 (65,8678 + 75,3247 = 141,1925 ÷ 2) · vela 8 67,154 · vela 9 62,639
  const m2 = Ix.rsiMedia(velas, 2, 2).map(x => x == null ? null : +x.toFixed(3))
  ok(JSON.stringify(m2.slice(3)) === JSON.stringify([76.19, 70.13, 68.013, 73.675, 70.596, 67.154, 62.639]) && m2[2] === null, `su media de 2 velas (${m2.slice(3).join(' · ')}); sin dato mientras falte algún RSI`)
  const fila = (xs) => xs.map(x => x == null ? '·' : x ? 'S' : 'n').join('')
  const enc = K.CONDICIONES_NIVEL.rsiMedia.serie(velas, { periodo: 2, n: 2, lado: 'encima' })
  ok(fila(enc) === '···SnSnSnS', `RSI sobre su media en las velas 3, 5, 7 y 9 (${fila(enc)})`)
  // Pre-cruce con la media de 3: vela 9 RSI 66,295, media (75,325 + 58,983 + 66,295) / 3 = 66,868 → por debajo a 0,573 puntos y sube (58,983 → 66,295).
  const pre = (sentido, puntos) => K.rsiCercaMedia.serie(velas, { periodo: 2, n: 3, puntos, sentido })
  ok(fila(pre('alAlza', 2)) === '····nnnnnS', `a punto de cruzarla al alza (2 puntos): solo la vela 9 (${fila(pre('alAlza', 2))})`)
  ok(fila(pre('aLaBaja', 2)) === '····nnnnnn', `a la baja (2 puntos): ninguna; la vela 7 está a 1,1 por encima pero sube (${fila(pre('aLaBaja', 2))})`)
  ok(fila(pre('alAlza', 0.5)) === '····nnnnnn', `con 0,5 puntos tampoco la 9 (está a 0,573) (${fila(pre('alAlza', 0.5))})`)

  // ── 2 · Catálogo, frases, dibujo ──
  ok(!!Df.CONDICIONES_EDITOR.rsiMedia && !!Df.CONDICIONES_EDITOR.rsiCercaMedia, 'las dos, en el catálogo del creador')
  ok(['rsiMedia', 'rsiCruzaMedia', 'rsiCercaMedia'].every(k => F.CATALOGO.some(x => x.clave === k)), 'en la lista: frente a su media, cruza su media, a punto de cruzarla')
  const fr = Df.fraseCond({ c: 'rsiCercaMedia', p: { periodo: 9, n: 5, puntos: 2, sentido: 'alAlza' } }, {})
  ok(/RSI de 9 .*2 puntos o menos de cruzar al alza su media de 5 velas/.test(fr), `frase: «${fr}»`)
  ok(K.rsiCercaMedia.valida({ periodo: 9, n: 5, puntos: 2, sentido: 'otro' }).length > 0, 'un sentido que no existe no vale')
  const def = (si) => ({ entrada: { senal: si }, stops: [], salidas: [] })
  const ind = S.indicadoresDe(def({ c: 'Y', de: [{ c: 'rsiNivel', p: { periodo: 14, umbral: 30, lado: 'encima' } }, { c: 'rsiMedia', p: { periodo: 14, n: 9, lado: 'encima' } }] }), {})
  ok(ind.osciladores.length === 1 && ind.osciladores[0].media === 9 && ind.osciladores[0].nivel === 30, 'con «RSI > 30» y «RSI > su media», UN panel del RSI con su nivel y su media')
  const ind2 = S.indicadoresDe(def({ c: 'rsiCercaMedia', p: { periodo: 9, n: 5, puntos: 2, sentido: 'alAlza' } }), {})
  ok(ind2.osciladores.length === 1 && ind2.osciladores[0].media === 5, 'solo el pre-cruce: su panel del RSI (9) con la media de 5')
  const ser = G.seriesOsciladores(ind2.osciladores, velas)
  ok(ser.some(s => s.clave === 'ind_rsiM9_5' && s.panel === 'ind:rsi9') && ser.some(s => s.clave === 'ind_rsi9'), 'en el gráfico grande: la media en el mismo panel que el RSI')

  // ── 3 · Una estrategia: compra cuando el RSI cruza al alza su media y vende cuando la cruza a la baja ──
  let x = 100, s0 = 5; const rnd = () => { s0 = (s0 * 1103515245 + 12345) % 2147483648; return s0 / 2147483648 }
  const vs = []
  for (let i = 0; i < 500; i++) { const ab = x, ci = ab * (1 + Math.sin(i / 15) * 0.008 + (rnd() - 0.5) * 0.02); vs.push({ date: new Date(Date.UTC(2015, 0, 1) + i * 86400000).toISOString().slice(0, 10), open: ab, high: Math.max(ab, ci) * 1.005, low: Math.min(ab, ci) * 0.995, close: ci, volume: 1e6 }); x = ci }
  const base = P.VACIA(), p = { periodo: 9, n: 5 }
  const d = { ...base, entrada: { ...base.entrada, senal: { c: 'cruza', de: { c: 'rsiMedia', p: { ...p, lado: 'encima' } } } },
    salidas: [{ tipo: 'condicion', si: { c: 'cruza', de: { c: 'rsiMedia', p: { ...p, lado: 'debajo' } } }, precio: 'apertura', motivo: 'senal' }] }
  const errs = Df.validaDefinicion(d)
  let ops = null, error = null
  try { const rr = I.interpreta(d, vs, {}); ops = rr.trades || rr.operaciones || rr } catch (e) { error = e.message }
  const ri = Ix.rsi(vs, 9), mi = Ix.rsiMedia(vs, 9, 5), idx = Object.fromEntries(vs.map((v, i) => [v.date, i]))
  const cruzaArriba = (t) => ri[t] > mi[t] && ri[t - 1] <= mi[t - 1], cruzaAbajo = (t) => ri[t] < mi[t] && ri[t - 1] >= mi[t - 1]
  const bien = ops && ops.length > 5 && ops.every(o => cruzaArriba(idx[o.entryDate] - 1) && (o.exitDate === vs.at(-1).date || cruzaAbajo(idx[o.exitDate] - 1)))
  ok(!errs.length && !error && bien, error || errs.join(' | ') || `${ops?.length} operaciones: cada compra, la vela después de cruzar al alza; cada venta, la vela después de cruzar a la baja`)

  console.log(`rsi-media: ${fallos ? fallos + ' FALLOS' : 'todas bien'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.stack); process.exit(1) })

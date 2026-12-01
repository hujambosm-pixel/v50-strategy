// scripts/comprobaciones/stop-atr-maximo.js — P5 (docs/builder.md §301): el stop que sube k ATR por debajo del máximo desde la compra
// («chandelier»). Cuentas a mano con velas inventadas (ATR de 1 vela = el rango verdadero de esa vela), tarjeta, frase y pantalla.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client')), h = React.createElement
  const T = require(R + '/lib/builder/tarjetas.js'), Df = require(R + '/lib/editor/definicion.js'), I = require(R + '/lib/editor/interprete.js'), P = require(R + '/lib/builder/plantillas.js')

  // ── 1 · A mano. Compra cuando el cierre sube frente al de ayer (a la apertura siguiente). Stop: 1 × ATR (1) bajo el máximo.
  //   d1 cierra 101,5 > 100 → compra d2 a 101. ATR de d1 = rango verdadero máx(102 − 99,5, |102 − 100|, |99,5 − 100|) = 2,5 → stop 98,5.
  //   d3: máximo desde la compra = máx(101, 104 de d2) = 104; ATR de d2 = máx(3,5, 2,5, 1) = 3,5 → stop 100,5.
  //   d4: máximo = máx(104, 106 de d3) = 106; ATR de d3 = máx(4, 3, 1) = 4 → stop 102; d4 baja a 100 → vende a 102.
  //   Con «el cierre más alto»: d3 máx(101, 103) − 3,5 = 99,5; d4 máx(103, 105) − 4 = 101 → vende a 101.
  const v = (date, open, high, low, close) => ({ date, open, high, low, close, volume: 1e6 })
  const velas = [v('2024-01-01', 100, 101, 99, 100), v('2024-01-02', 100, 102, 99.5, 101.5), v('2024-01-03', 101, 104, 100.5, 103),
    v('2024-01-04', 103, 106, 102, 105), v('2024-01-05', 105, 105.5, 100, 101)]
  let d = T.anadeStopDef(P.VACIA(), 'atrMaximo')
  ok(d.stops[0].tipo === 'atrMaximo' && d.stops[0].k === 3 && d.stops[0].periodo === 22 && d.stops[0].desde === 'high' && T.stopEditable(d.stops[0]), 'el stop nuevo: 3 × ATR (22) bajo el máximo, en la casilla')
  d = T.ponNumeroStop(T.ponNumeroStop(d, 0, ['k'], 1), 0, ['periodo'], 1)
  const def = { ...d, entrada: { ...d.entrada, senal: { c: 'cambioPrecio', p: { n: 1, lado: 'encima' } } } }
  const errs = Df.validaDefinicion(def)
  ok(!errs.length, `la definición es válida${errs.length ? ': ' + errs.join(' | ') : ''}`)
  const corre = (dd) => { const r = I.interpreta(dd, velas, {}); return (r.trades || r.operaciones || r)[0] }
  let t0 = null, e1 = null; try { t0 = corre(def) } catch (e) { e1 = e.message }
  const txt = (t) => t && `${t.entryDate} ${t.entryPrice ?? t.entryPx} → ${t.exitDate} ${t.exitPrice ?? t.exitPx}`
  ok(!e1 && t0?.entryDate === '2024-01-03' && +(t0.entryPrice ?? t0.entryPx) === 101 && t0.exitDate === '2024-01-05' && +(t0.exitPrice ?? t0.exitPx) === 102, e1 || `desde el máximo: compra el 03/01 a 101, el stop sube 98,5 → 100,5 → 102 y vende el 05/01 a 102 (${txt(t0)})`)
  const hist = (t0?.stopHistory || []).map(x => x.stopPx)
  ok(JSON.stringify(hist) === JSON.stringify([98.5, 100.5, 102]), `su historial: 98,5 · 100,5 · 102 (${hist.join(' · ')})`)
  const dc = T.ponDesdeAtr(def, 0, 'close')
  let t1 = null; try { t1 = corre(dc) } catch (e) { e1 = e.message }
  ok(t1?.exitDate === '2024-01-05' && +(t1.exitPrice ?? t1.exitPx) === 101, `desde el cierre más alto: vende a 101 (${txt(t1)})`)

  // ── 2 · Frases y validación ──
  const fr = T.fraseStopTarjeta(def.stops[0], {})
  ok(fr === 'un stop a 1 × ATR (1) por debajo del máximo desde la compra, que sube con él y nunca baja', `frase de la tarjeta: «${fr}»`)
  ok(/cierre más alto/.test(Df.fraseStop(dc.stops[0], {})), 'la frase del motor dice «cierre más alto» con esa opción')
  ok(Df.validaDefinicion(T.ponDesdeAtr(def, 0, 'low')).some(e => /cierre más alto/.test(e)), 'un «desde» que no es máximo ni cierre no vale')
  ok(T.PIEZAS.some(p => p.id === 'atrMaximo') && T.TIPOS_STOP.some(p => p.tipo === 'atrMaximo'), 'en el desplegable de stops, con su «?»')

  // ── 3 · La pantalla ──
  const Ed = require(R + '/components/BuilderEditor.js')
  const f = { id: 'e1', name: 'Sigue la tendencia', description: '', definition: { ...def, nombre: 'Sigue la tendencia' }, params: { intervalo: 'diario' } }
  const m = D.monta(h(Ed.default, { fila: f, estrategias: [f], apiFetch: async () => ({ ok: true, status: 200, json: async () => ({}) }) }), RDC)
  await D.espera(60)
  const sel = m.raiz.busca(x => x.getAttribute && x.getAttribute('data-atr-desde') != null)
  ok(!!sel && /× ATR/.test(sel.parentNode?.textContent || m.raiz.textContent), 'en la tarjeta: «Stop a k × ATR (N) por debajo del [máximo ▾] desde la compra»')
  m.quita()

  console.log(`stop-atr-maximo: ${fallos ? fallos + ' FALLOS' : 'todas bien'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.stack); process.exit(1) })

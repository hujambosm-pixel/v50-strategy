// scripts/comprobaciones/stop-condicion.js — P1 (docs/builder.md §298): el stop que sube «cada vez que pasa una condición del catálogo»
// (no solo «una vela cierra bajo su media»). Las funciones puras, el intérprete con velas inventadas y cuentas a mano, y la pantalla montada.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client')), h = React.createElement
  const T = require(R + '/lib/builder/tarjetas.js'), Df = require(R + '/lib/editor/definicion.js')
  const P = require(R + '/lib/builder/plantillas.js'), I = require(R + '/lib/editor/interprete.js')

  // ── 1 · Las funciones puras ──
  let d = T.anadeStopDef(P.VACIA(), 'trailing')
  ok(T.trailingClasico(d.stops[0]) && T.stopEditable(d.stops[0]), 'el stop que sube nuevo es el de siempre («cierra bajo su media»), en la casilla')
  const BAJA = { cond: { c: 'cambioPrecio', p: { n: 1, lado: 'debajo' } }, env: null }
  d = T.ponCondTrailing(d, 0, BAJA)
  ok(!T.trailingClasico(d.stops[0]) && T.stopEditable(d.stops[0]) && JSON.stringify(d.stops[0].si) === JSON.stringify(BAJA.cond), 'con otra condición del catálogo: se guarda en «si» y sigue en la casilla')
  ok(T.camposStop(d.stops[0]).length === 1 && T.camposStop(d.stops[0])[0][0].join('.') === 'nivel.velas', 'sus números: solo «las últimas N velas» (los de la condición, en su fila)')
  ok(Object.keys(T.erroresProteccion(T.leeProteccion(d), d, {}).stops[0]).length === 0, 'sin errores (no pide el periodo de una media que no tiene)')
  const fr = T.fraseStopTarjeta(d.stops[0], {})
  ok(/^un stop que sube y nunca baja: cada vez que .+ \(al cierre\), pasa al mínimo de esa vela$/.test(fr), `su frase: «${fr}»`)
  const dc = T.ponCondTrailing(d, 0, { cond: { c: 'mediaVsMedia', p: { tipoRapida: 'EMA', periodoRapida: 10, tipoLenta: 'EMA', periodoLenta: 20, lado: 'debajo' } }, env: 'cruza' })
  ok(dc.stops[0].si.c === 'cruza' && T.stopEditable(dc.stops[0]) && T.condTrailing(dc.stops[0])?.env === 'cruza', 'un cruce («la EMA 10 cruza bajo la EMA 20») también')
  // §494: con «Siempre», el stop sube en cada vela (no «vende al día siguiente»), y sin condiciones de venta no se dice que venda a la apertura.
  const ds = T.ponCondTrailing(d, 0, { cond: { c: 'siempre', p: {} }, env: null }), F = require(R + '/lib/builder/fichas.js'), rg = T.reglaDe({ ...ds, entrada: { ...ds.entrada, senal: { c: 'cambioPrecio', p: { n: 1, lado: 'encima' } } } }, {})
  ok(T.fraseStopTarjeta(ds.stops[0], {}) === 'un stop que sube y nunca baja: al cierre de cada vela, pasa al mínimo de esa vela' && /^stop móvil: en cada vela, sube al mínimo de esa vela/.test(Df.fraseStop(ds.stops[0], {})), 'con «Siempre»: «al cierre de cada vela, pasa al mínimo de esa vela»')
  ok(F.FICHAS.siempre.nota({}, { tarjeta: 'stop' }) === 'el stop sube en cada vela' && F.FICHAS.siempre.nota({}, { tarjeta: 'venta' }) === 'vende al día siguiente de comprar', 'su nota: en el stop, «el stop sube en cada vela»; en la venta, la de siempre')
  ok(!/vendo a la apertura/i.test(rg) && /, sin objetivo\.$/.test(rg), `sin condiciones de venta, la regla no dice que venda a la apertura: «${rg}»`)
  ok(/97 €.*103 €/.test(T.ejemploStop(ds.stops[0])) && !/media/.test(T.ejemploStop(d.stops[0])) && /bajo su media/.test(T.ejemploStop(T.anadeStopDef(P.VACIA(), 'trailing').stops[0])), 'el ejemplo, acorde con cuándo sube')
  ok(T.trailingClasico(T.ponCondTrailing(d, 0, T.TRAILING_CLASICO).stops[0]), 'volver a «cierra bajo su media» deja el de siempre')

  // ── 2 · El intérprete, con velas inventadas y cuentas a mano ──
  // Compra cuando el cierre sube frente al de ayer (a la apertura siguiente); stop que sube al mínimo de la vela cada vez que el cierre BAJA.
  //   d1 cierra 102 > 100 → compra d2 a 102 · d4 cierra 104 < 107 → stop al mínimo de d4 = 103 · d5 baja a 102,5 → vende a 103.
  const v = (date, open, high, low, close) => ({ date, open, high, low, close, volume: 1e6 })
  const velas = [v('2024-01-01', 100, 101, 99, 100), v('2024-01-02', 100, 103, 100, 102), v('2024-01-03', 102, 106, 101, 105),
    v('2024-01-04', 105, 108, 104, 107), v('2024-01-05', 107, 107.5, 103, 104), v('2024-01-06', 104, 106, 102.5, 105)]
  let def = { ...d, entrada: { ...d.entrada, senal: { c: 'cambioPrecio', p: { n: 1, lado: 'encima' } } } }
  const errs = Df.validaDefinicion ? Df.validaDefinicion(def) : []
  ok(!errs || !errs.length, `la definición es válida${errs?.length ? ': ' + errs.join(' | ') : ''}`)
  let ops = null, error = null
  try { const r = I.interpreta(def, velas, {}); ops = (r.trades || r.operaciones || r) } catch (e) { error = e.message }
  const t0 = ops?.[0]
  ok(!error && t0 && t0.entryDate === '2024-01-03' && +(t0.entryPrice ?? t0.entryPx) === 102 && t0.exitDate === '2024-01-06' && +(t0.exitPrice ?? t0.exitPx) === 103,
    error ? `el intérprete falló: ${error}` : `compra el 03/01 a 102 y el stop (subido a 103 al bajar el cierre el 05/01) vende el 06/01 a 103 (${t0 && `${t0.entryDate} ${t0.entryPrice ?? t0.entryPx} → ${t0.exitDate} ${t0.exitPrice ?? t0.exitPx}`})`)
  // Con la condición de siempre (EMA 10) en estas mismas velas el stop no se mueve (nunca cierra bajo su EMA 10 antes del 06/01): no vende ahí.
  let ops2 = null; try { ops2 = I.interpreta(T.ponCondTrailing(def, 0, T.TRAILING_CLASICO), velas, {}); ops2 = ops2.trades || ops2.operaciones || ops2 } catch (_) {}
  ok(ops2 && !(ops2[0]?.exitDate === '2024-01-06' && +(ops2[0]?.exitPrice ?? ops2[0]?.exitPx) === 103), 'con «cierra bajo su EMA 10» no sale igual: la condición manda')

  // ── 3 · La pantalla montada ──
  const Ed = require(R + '/components/BuilderEditor.js')
  const base = T.anadeStopDef(P.VACIA(), 'trailing')
  const f = { id: 'e1', name: 'Sigue la tendencia', description: '', definition: { ...base, nombre: 'Sigue la tendencia' }, params: { intervalo: 'diario' } }
  const m = D.monta(h(Ed.default, { fila: f, estrategias: [f], apiFetch: async () => ({ ok: true, status: 200, json: async () => ({}) }) }), RDC)
  await D.espera(60)
  const caja = (n) => m.raiz.busca(x => x.getAttribute && x.getAttribute(n) != null)
  ok(!!caja('data-trailing-otra') && !caja('data-trailing-cond'), 'el de siempre, con el botón «✎ con otra condición»')
  D.pulsa(caja('data-trailing-otra')); await D.espera(30)
  const cond = caja('data-trailing-cond')
  ok(!!cond && !!cond.busca(x => x.getAttribute && x.getAttribute('data-fila') === 'precioVsMedia') && /Cada vez que pasa esto/.test(cond.textContent), 'al pulsarlo, la fila del catálogo («Cada vez que pasa esto…»), empezando por la de la media')
  const quita = cond.busca(x => x.getAttribute && x.getAttribute('aria-label') === 'Quitar esta condición')
  D.pulsa(quita); await D.espera(30)
  ok(!!caja('data-trailing-otra') && !caja('data-trailing-cond'), '× vuelve a «cierra bajo su media»')
  m.quita()

  console.log(`stop-condicion: ${fallos ? fallos + ' FALLOS' : 'todas bien'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.stack); process.exit(1) })

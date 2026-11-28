// scripts/comprobaciones/tarjetas-v50.js — las piezas de la 1 V50 en las tarjetas (docs/builder.md §291): el stop en el mínimo de la vela de la
// señal «o en su EMA, si está más abajo», que «se quita cuando el stop que sube lo supera», y el trailing «solo por encima del precio de
// compra». Las funciones puras y la pantalla montada (domFalso.js); y lo más importante: con las tarjetas sale la MISMA definición que la 1 V50
// de siempre (lib/editor/ejemplos.js DEF_V50), y el intérprete da las MISMAS operaciones con velas inventadas.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client')), h = React.createElement
  const T = require(R + '/lib/builder/tarjetas.js'), Ej = require(R + '/lib/editor/ejemplos.js'), Df = require(R + '/lib/editor/definicion.js')
  const P = require(R + '/lib/builder/plantillas.js'), I = require(R + '/lib/editor/interprete.js')

  // ── 1 · Las funciones puras ──
  let d = P.VACIA()
  d = T.anadeStopDef(d, 'nivel'); d = T.anadeStopDef(d, 'trailing')
  ok(T.emaDelNivel(d.stops[0]) === null && T.stopEditable(d.stops[0]) && T.stopEditable(d.stops[1]), 'los dos stops nuevos se editan en la casilla; el del nivel, sin EMA')
  d = T.ponEmaNivel(d, 0, 10)
  ok(JSON.stringify(d.stops[0].de) === '[{"media":{"tipo":"EMA","periodo":10}},{"campo":"low"}]' && T.emaDelNivel(d.stops[0]) === 10 && T.stopEditable(d.stops[0]), 'con «o en su EMA (10)»: el más bajo entre la EMA 10 y el mínimo')
  d = T.ponNumeroStop(d, 0, ['de', 0, 'media', 'periodo'], 12)
  ok(Array.isArray(d.stops[0].de) && d.stops[0].de[0].media.periodo === 12 && d.stops[0].de[1].campo === 'low', 'cambiar el periodo de esa EMA conserva la lista (12)')
  d = T.ponNumeroStop(d, 0, ['de', 0, 'media', 'periodo'], 10)
  d = T.ponRetira(d, 0, true)
  ok(d.stops[0].retiraSiSupera === d.stops[1].id && T.stopEditable(d.stops[0]), '«se quita cuando el stop que sube lo supera» apunta al trailing y sigue en la casilla')
  d = T.ponSinPerdidas(d, 1, true)
  ok(d.stops[1].soloSobreEntrada === true && T.stopEditable(d.stops[1]), 'el trailing «solo por encima del precio de compra», en la casilla')
  ok(T.ponSinPerdidas(d, 1, false).stops[1].soloSobreEntrada === undefined && T.ponRetira(d, 0, false).stops[0].retiraSiSupera === undefined && T.ponEmaNivel(d, 0, null).stops[0].de.length === 1, 'las tres casillas se desmarcan y la pieza vuelve a ser la de antes')
  ok(T.limpiaRetira(T.quitaStopDef(d, 1)).stops[0].retiraSiSupera === undefined, 'al quitar el trailing, «se quita cuando…» se va con él')
  ok(T.limpiaRetira(T.ponModoStops(d, 'masAlto')).stops[0].retiraSiSupera === undefined, 'con «Manda el más alto» no hace falta: se quita')
  ok(T.limpiaRetira(d) === d, 'sin nada que limpiar, la definición no cambia')
  const fr = T.fraseStopTarjeta(d.stops[0], {}), ft = T.fraseStopTarjeta(d.stops[1], {})
  ok(fr === 'un stop en el mínimo de la vela de la señal o en su EMA de 10, si está más abajo, que se quita cuando el stop que sube lo supera', `la frase del stop: «${fr}»`)
  ok(/^un stop que sube y nunca baja: .*, solo si queda por encima del precio de compra$/.test(ft), `la frase del trailing: «${ft}»`)
  const e0 = T.erroresProteccion(T.leeProteccion(T.ponNumeroStop(d, 0, ['de', 0, 'media', 'periodo'], 0)), d, {})
  ok(Object.keys(e0.stops[0]).length === 1 && /EMA/.test(Object.values(e0.stops[0])[0]), 'un periodo 0 de la EMA da su error en la casilla')
  ok(Object.keys(T.erroresProteccion(T.leeProteccion(T.ponEmaNivel(d, 0, null)), d, {}).stops[0]).length === 0, 'sin EMA, el stop del nivel no pide números (como antes)')

  // ── 2 · La 1 V50 con las tarjetas = la de siempre ──
  // Lo que hace la pantalla: compra con el cruce EMA 10 ≥ EMA 11 «solo el día que empieza», orden en el máximo que solo baja, cancelada con un
  // cierre bajo la EMA 10, salidas vigiladas ya en la vela de la compra; stop del nivel con EMA 10 que se quita con el trailing; trailing con la
  // EMA 10, mínimo de 1 vela, solo por encima de la compra; y «Vendo cuando» el cruce EMA 10 ≤ EMA 11 «solo el día que empieza».
  const cruce = (lado) => ({ c: 'cruza', de: { c: 'mediaVsMedia', p: { tipoRapida: 'EMA', periodoRapida: 10, tipoLenta: 'EMA', periodoLenta: 11, lado, comparacion: '≥' } } })
  let v = P.VACIA()
  v = { ...v, entrada: { ...v.entrada, senal: cruce('encima') } }
  v = T.ponModoOrden(v, 'maximo'); v = T.ponAjuste(v, 'soloBaja'); v = T.ponCancelar(v, { cond: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 10, lado: 'debajo' } }, env: null })
  v = T.ponVigilancia(v, true)
  v = T.anadeStopDef(v, 'nivel'); v = T.anadeStopDef(v, 'trailing')
  v = T.ponEmaNivel(v, 0, 10); v = T.ponRetira(v, 0, true); v = T.ponSinPerdidas(v, 1, true)
  v = { ...v, salidas: [{ tipo: 'condicion', si: cruce('debajo'), precio: 'apertura', motivo: 'cruce_bajista' }] }
  ok(Df.validaDefinicion ? Df.validaDefinicion(v).length === 0 : true, 'la definición hecha con las tarjetas es válida')
  const base = Ej.DEF_V50, valores = { emaR: 10, emaL: 11, sinPerdidas: true, stopLoss: 'tecnico_ema' }
  // Velas inventadas con tendencias y caídas (deterministas).
  let x = 100, s0 = 7; const rnd = () => { s0 = (s0 * 1103515245 + 12345) % 2147483648; return s0 / 2147483648 }
  const velas = []
  for (let i = 0; i < 1500; i++) {
    const deriva = Math.sin(i / 60) * 0.004, ab = x * (1 + (rnd() - 0.5) * 0.01), ci = ab * (1 + deriva + (rnd() - 0.5) * 0.03)
    const hi = Math.max(ab, ci) * (1 + rnd() * 0.012), lo = Math.min(ab, ci) * (1 - rnd() * 0.012)
    const f = new Date(Date.UTC(2015, 0, 1) + i * 86400000).toISOString().slice(0, 10)
    velas.push({ date: f, open: +ab.toFixed(4), high: +hi.toFixed(4), low: +lo.toFixed(4), close: +ci.toFixed(4), volume: 1e6 }); x = ci
  }
  const corre = (def, val) => {
    const r = I.interpreta(def, velas, val)
    return (r.trades || r.operaciones || r).map(t => `${t.entryDate} ${(+t.entryPrice || +t.entryPx).toFixed(4)} → ${t.exitDate} ${(+t.exitPrice || +t.exitPx).toFixed(4)}`)
  }
  let a = null, b = null, error = null
  try { a = corre(base, valores); b = corre(v, {}) } catch (e) { error = e.message }
  ok(!error && a.length > 10 && a.length === b.length && a.every((y, i) => y === b[i]), error ? `el intérprete falló: ${error}` : `con velas inventadas, las MISMAS operaciones que la 1 V50 de siempre (${a.length} y ${b.length})`)

  // ── 3 · La pantalla montada ──
  const Ed = require(R + '/components/BuilderEditor.js')
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => [], text: async () => '[]' })
  const f = { id: 'e1', name: 'Sigue la tendencia', description: '', definition: { ...v, nombre: 'Sigue la tendencia' }, params: { intervalo: 'diario' } }
  const m = D.monta(h(Ed.default, { fila: f, estrategias: [f], apiFetch: async () => ({ ok: true, status: 200, json: async () => ({}) }) }), RDC)
  await D.espera(60)
  const caja = (n) => m.raiz.busca(x => x.getAttribute && x.getAttribute(n) != null)
  const casilla = (n) => caja(n)?.todos?.(x => x.nodeName === 'INPUT')[0] || null
  ok(!!caja('data-ema-nivel') && !!caja('data-retira') && !!caja('data-sin-perdidas'), 'en la pantalla, las tres casillas nuevas')
  ok(D.propsDe(casilla('data-ema-nivel'))?.checked === true && D.propsDe(casilla('data-retira'))?.checked === true && D.propsDe(casilla('data-sin-perdidas'))?.checked === true, 'las tres marcadas, como en la estrategia')
  D.propsDe(casilla('data-sin-perdidas')).onChange({ target: { checked: false } }); await D.espera(30)
  ok(D.propsDe(casilla('data-sin-perdidas'))?.checked === false, 'desmarcar «solo por encima del precio de compra» la desmarca')
  ok(!m.raiz.textContent.includes('se cambia en el Editor clásico'), 'ningún stop sale como «se cambia en el Editor clásico»')
  m.quita()

  console.log(`tarjetas-v50: ${fallos ? fallos + ' FALLOS' : 'todas bien'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.stack); process.exit(1) })

// scripts/comprobaciones/plan-cartera-calculo.js — la cartera única: lo que se pide a /api/plan desde la pantalla (peticionesCartera de
// components/backtesting/PlanPorDentro.js, docs/builder.md §334). Las corre comunes.sh. Termina en 0 si todo va bien.
// 1 · LA PRUEBA DE ORO, con la foto de precios de la lista Degiro (sin red) y /api/plan entero (que pide a /api/multibacktest en el mismo
//     proceso): un plan de una estrategia con lista, como lo calcula hoy la pantalla (planDe + peticionPorDentro), y el MISMO plan abierto
//     como cartera (ajustesDeCartera → peticionesCartera) piden lo mismo y acaban con la misma evaluación, al céntimo. Diarias y semanales,
//     varios repartos y comisiones.
// 2 · Cartera con dos estrategias con lista al 50 % (cada una con su dinero, sin impuestos ni aportaciones, comisión de % sin mínimo):
//     acaba con lo mismo que las dos por separado con 5.000 € cada una. Y una cartera de activo + estrategia con lista: su petición lleva
//     su parte del dinero (60 % → 6.000 €) y calcula.
// 3 · Lo que no se pide y por qué: estrategia borrada, regla cambiada, sin valores; el apalancamiento con lista se deja fuera y se dice.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-del-arnes'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ
const E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const Pl = require(R + '/lib/planes/plan.js'), Pa = require(R + '/lib/builder/planPantalla.js'), Li = require(R + '/lib/planes/lista.js')
  const CP = require(R + '/lib/builder/carteraPantalla.js'), PD = require(R + '/components/backtesting/PlanPorDentro.js')
  const est = E.FILAS.find(s => s.name === 'Prueba editor EMA20'), ST = E.FILAS.find(s => s.name === 'SuperTrend 10/3')
  if (!est || !ST) throw new Error('faltan «Prueba editor EMA20» o «SuperTrend 10/3»')
  const estrategiaDe = (id) => [est, ST].find(s => String(s.id) === String(id)) || null
  const SIMB = ['AAPL', 'AMZN', 'ASML', 'GOOGL', 'MA', 'META', 'MSFT', 'NFLX', 'NVDA', 'TSLA', 'UNH', 'V']

  const foto = require(path.join(E.DATOS, 'foto_degiro.json'))
  foto.QQQ = foto.AAPL; foto.SPY = foto.MSFT; foto.GLD = foto.MA   // QQQ, SPY y GLD no están en la foto: velas de otros con su nombre
  E.estado.foto = foto; E.estado.enCurso = false
  for (const s of Object.keys(foto)) E.llenaCache(s, { desde: '2006-01-01' })
  { const orig = globalThis.fetch; globalThis.fetch = async (url, o) => { const m = String(url).match(/\/rest\/v1\/strategies\?id=eq\.([^&]+)/); if (m) { const s = E.ESTRATEGIAS.get(m[1]); const filas = s ? [{ code_js: s.code_js, params: s.params, name: s.name, definition: s.definition ?? null }] : []; return { ok: true, status: 200, json: async () => filas, text: async () => JSON.stringify(filas) } } return orig(url, o) } }
  const HP = require(R + '/pages/api/plan.js').default
  const pide = async (cuerpo) => { const r = await E.llama(HP, { curvas: true, libro: true, ...cuerpo }); return { status: r.status, j: (() => { try { return JSON.parse(r.cuerpo) } catch (_) { return null } })() } }

  // ── 1 · La prueba de oro ──
  const aBase = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', donde: 'lista', periodo: 'todo', capital: 10000, aportacion: 300, impuestos: 'ES-ahorro', ocioso: 'GLD', comisionTipo: 'fija', comisionFija: 0.185 }
  const CASOS = [
    { n: 'EMA20 · concentrado máx. 4 · 300 €/mes · oro · impuestos · 0,185 €', a: { lista: Li.mergeLista({ simbolos: SIMB, modo: 'concentrado', maxPosiciones: 4 }) } },
    { n: 'EMA20 · compartido · sin aportaciones · liquidez · 0,10 %', a: { lista: Li.mergeLista({ simbolos: SIMB, modo: 'compartido' }), aportacion: 0, ocioso: 'LIQUIDEZ', comisionTipo: 'pct', comision: 0.1 } },
    { n: 'SuperTrend · slots · semanales · 300 €/mes', est: ST, a: { lista: Li.mergeLista({ simbolos: SIMB.slice(0, 6), modo: 'slots' }), velas: 'semanales' } },
    { n: 'EMA20 · concentrado · semanales · oro', a: { lista: Li.mergeLista({ simbolos: SIMB, modo: 'concentrado', maxPosiciones: 3 }), velas: 'semanales' } },
  ]
  for (const k of CASOS) {
    const e = k.est || est, a = { ...aBase, ...k.a }
    const planViejo = Pl.planListaCalculable(Pa.planDe(a, e)).plan, cuerpoViejo = PD.peticionPorDentro({ a, estrategia: e })
    const { a: aN, avisos } = CP.ajustesDeCartera(planViejo)
    const n = PD.peticionesCartera({ a: aN, estrategiaDe })
    ok(!avisos.length && !n.motivo && n.cuerpoLista && !n.cuerposLista && JSON.stringify(n.cuerpoLista) === JSON.stringify(cuerpoViejo) && n.plan.formato === 2,
      `${k.n}: abierto como cartera, pide lo mismo al Backtesting${n.motivo ? ' (' + n.motivo + ')' : ''}`)
    const [v, c] = [await pide({ plan: planViejo, cuerpoLista: cuerpoViejo }), await pide({ plan: n.plan, cuerpoLista: n.cuerpoLista })]
    const mv = v.j?.evaluacion?.plan, mc = c.j?.evaluacion?.plan
    ok(v.status === 200 && c.status === 200 && JSON.stringify(mv) === JSON.stringify(mc) && JSON.stringify(v.j.evaluacion.referencias) === JSON.stringify(c.j.evaluacion.referencias),
      `${k.n}: misma evaluación (${mv ? mv.medidas.valorNeto.toFixed(2) : v.status + ' ' + v.j?.error} € y ${mc ? mc.medidas.valorNeto.toFixed(2) : c.status + ' ' + c.j?.error} €)`)
  }

  // ── 2 · Varias piezas ──
  {
    const fx = (k, e, l, peso) => ({ ...CP.piezaEstrategiaNueva(k, peso, e.id, 'AAPL'), donde: 'lista', lista: Li.mergeLista(l), foto: null })
    const sinCostes = { ...aBase, aportacion: 0, impuestos: 'ninguno', ocioso: 'LIQUIDEZ', comisionTipo: 'pct', comision: 0.1 }
    const lE = { simbolos: SIMB, modo: 'concentrado', maxPosiciones: 4 }, lS = { simbolos: SIMB.slice(0, 6), modo: 'compartido' }
    const a2 = { ...sinCostes, cartera: { piezas: [fx('e1', est, lE, 50), fx('e2', ST, lS, 50)], aportaciones: 'ahora', normas: [] } }
    const n2 = PD.peticionesCartera({ a: a2, estrategiaDe })
    ok(!n2.motivo && !n2.cuerpoLista && Object.keys(n2.cuerposLista || {}).join() === 'e1,e2' && n2.cuerposLista.e1.cfg.capitalIni === 5000 && n2.cuerposLista.e2.cfg.capitalIni === 5000,
      `dos estrategias con lista al 50 %: una petición por pieza, cada una con 5.000 € ${n2.motivo || ''}`)
    const r2 = await pide({ plan: n2.plan, cuerposLista: n2.cuerposLista })
    const solo = async (e, l) => { const a = { ...sinCostes, capital: 5000, lista: Li.mergeLista(l) }; const r = await pide({ plan: Pl.planListaCalculable(Pa.planDe(a, e)).plan, cuerpoLista: PD.peticionPorDentro({ a, estrategia: e }) }); return r.j?.evaluacion?.plan?.medidas?.valorNeto }
    const vE = await solo(est, lE), vS = await solo(ST, lS), v2 = r2.j?.evaluacion?.plan?.medidas?.valorNeto
    ok(r2.status === 200 && Math.abs(v2 - (vE + vS)) < 0.01, `cada una con su dinero: la cartera = las dos por separado con 5.000 € (${v2?.toFixed(2) ?? r2.status + ' ' + r2.j?.error} € = ${vE?.toFixed(2)} + ${vS?.toFixed(2)})`)
    // §467: la parte en valores del plan entero = la media de las dos, cada una pesada por su dinero de ese día (nunca más del 100 %).
    const c2 = Pa.cifrasPlan(r2.j, n2.plan), rep = r2.j.evaluacion.plan.ejecucion.libro.reparto, k9 = Math.floor(rep.length / 2)
    ok(c2.enOcioso >= 0 && c2.enOcioso <= 1 && c2.curva.dentro.every(x => x >= 0 && x <= 1 + 1e-9) && Math.abs(c2.curva.dentro[k9] - rep[k9].valores / r2.j.evaluacion.plan.ejecucion.serie[k9].patrimonio) < 1e-9 && c2.anios.every(x => x.enOcioso >= 0 && x.enOcioso <= 1),
      `dos estrategias con lista: «En el ocioso» entre 0 y 100 % (${(c2.enOcioso * 100).toFixed(1)} %)`)
    const a3 = { ...aBase, cartera: { piezas: [CP.piezaActivoNueva('a1', 40, 'MSFT'), fx('e1', est, lE, 60)], aportaciones: 'partida', normas: [] } }
    const n3 = PD.peticionesCartera({ a: a3, estrategiaDe }), r3 = await pide({ plan: n3.plan, cuerposLista: n3.cuerposLista })
    ok(!n3.motivo && n3.cuerposLista?.e1?.cfg.capitalIni === 6000 && r3.status === 200 && r3.j.evaluacion.plan.medidas.valorNeto > 0,
      `40 % MSFT + 60 % EMA20 en 12 valores (300 €/mes, oro, impuestos): la petición con 6.000 € y calcula (${r3.j?.evaluacion?.plan?.medidas?.valorNeto?.toFixed(2) ?? r3.status + ' ' + r3.j?.error} €)`)
    const a4 = { ...a3, cartera: { ...a3.cartera, piezas: [a3.cartera.piezas[0], { ...a3.cartera.piezas[1], donde: 'accion', activo: 'NVDA' }] } }
    const n4 = PD.peticionesCartera({ a: a4, estrategiaDe })
    ok(!n4.motivo && !n4.cuerpoLista && !n4.cuerposLista && n4.plan.formato === 2, 'sin listas: el plan solo, sin peticiones al Backtesting')
  }

  // ── 3 · Lo que no se pide ──
  {
    const a = { ...aBase, lista: Li.mergeLista({ simbolos: SIMB, modo: 'concentrado', maxPosiciones: 4 }) }
    const { a: aN } = CP.ajustesDeCartera(Pl.planListaCalculable(Pa.planDe(a, est)).plan)
    const borrada = PD.peticionesCartera({ a: aN, estrategiaDe: () => null })
    ok(/borrada/.test(borrada.motivo || '') && !borrada.cuerpoLista, `estrategia borrada: no se pide y lo dice («${borrada.motivo}»)`)
    const otra = { ...est, definition: JSON.parse(JSON.stringify(est.definition)) }
    otra.params = { ...(typeof est.params === 'string' ? JSON.parse(est.params || '{}') : est.params || {}), ema: 30 }
    const cambiada = PD.peticionesCartera({ a: aN, estrategiaDe: (id) => String(id) === String(est.id) ? otra : null })
    ok(/ha cambiado/.test(cambiada.motivo || '') && !cambiada.cuerpoLista, `regla cambiada desde que se guardó: no se pide y lo dice`)
    const sinValores = PD.peticionesCartera({ a: { ...aN, cartera: { ...aN.cartera, piezas: aN.cartera.piezas.map(p => ({ ...p, lista: { ...p.lista, simbolos: [] } })) } }, estrategiaDe })
    ok(sinValores.motivo === 'Elige al menos un valor de la lista.', `sin valores: «${sinValores.motivo}»`)
    const ap2 = PD.peticionesCartera({ a: { ...aN, cartera: { ...aN.cartera, piezas: aN.cartera.piezas.map(p => ({ ...p, apalancamiento: 2 })) } }, estrategiaDe })
    ok(!ap2.motivo && JSON.stringify(ap2.ignorado) === '["apalancamiento"]' && ap2.plan.cartera.piezas[0].apalancamiento === 1, 'con ×2 y lista: se calcula sin apalancar y lo dice (ignorado)')
  }

  console.log(fallos ? `FALLOS: ${fallos}` : 'plan-cartera-calculo: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

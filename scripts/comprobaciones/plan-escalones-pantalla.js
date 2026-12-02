// scripts/comprobaciones/plan-escalones-pantalla.js — la PANTALLA de los escalones de caída de una parte Buy&Hold (docs/builder.md §307;
// boceto bocetos/plan-escalones.html): «Rellenar» a mano, los escalones nuevos, «Así se lee», la ida y vuelta por los ajustes del plan
// (válidos para el motor) y el montaje con estado (añadir, quitar, cambiar un %, «solo cuando», rellenar). Las corre comunes.sh.
// Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = (x) => JSON.stringify(x)

;(async () => {
  D.pon()
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), Pa = require(R + '/lib/builder/planPantalla.js'), G = require(R + '/lib/builder/escalonesPesos.js'), Lt = require(R + '/lib/lotesLab.js')
  const J = (x) => Lt.jsonCanonico(x)
  const parte = (o = {}) => ({ ...Pa.bloquePesosNuevo('b1', 100), pesos: [{ simbolo: 'SPY', peso: 90 }, { simbolo: 'TQQQ', peso: 10 }], ...o })

  // ── 1 · Lo puro ──
  const r = G.rellenaEscalones(parte(), { cada: 10, puntos: 10, de: 'SPY', a: 'TQQQ', n: 3 })
  ok(txt(r) === txt([{ pct: 10, pesos: [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }] }, { pct: 20, pesos: [{ simbolo: 'SPY', peso: 0.7 }, { simbolo: 'TQQQ', peso: 0.3 }] }, { pct: 30, pesos: [{ simbolo: 'SPY', peso: 0.6 }, { simbolo: 'TQQQ', peso: 0.4 }] }]), `«Rellenar» 90/10, cada 10 % → 10 puntos de SPY a TQQQ: 80/20, 70/30, 60/40`)
  const r2 = G.rellenaEscalones(parte(), { cada: 15, puntos: 5, de: 'SPY', a: 'QLD', n: 2 })
  ok(txt(r2.map(p => [p.pct, p.pesos.map(q => `${q.simbolo} ${Math.round(q.peso * 100)}`)])) === txt([[15, ['SPY 85', 'TQQQ 10', 'QLD 5']], [30, ['SPY 80', 'TQQQ 10', 'QLD 10']]]), 'a un símbolo que no está en la partida (QLD): entra con sus puntos')
  ok(G.rellenaEscalones(parte({ pesos: [{ simbolo: 'SPY', peso: 20 }, { simbolo: 'TQQQ', peso: 80 }] }), { cada: 10, puntos: 10, de: 'SPY', a: 'TQQQ', n: 5 }).length === 2, 'se para cuando el de origen se queda sin peso')
  const E = G.escalonesNuevos(parte())
  ok(E.mide.quien === 'SPY' && E.mide.desde === 'maxHist' && E.pasos.length === 3 && E.confirma === null && E.hondo === 'directo' && E.veces === 'una', 'al pulsar «+ Escalones»: SPY desde su máximo histórico, 3 escalones, sin «solo cuando», directo, una vez')
  const fr = G.fraseEscalones(E, { cada: 'condicion' })[0]
  ok(/cuánto ha caído SPY desde su máximo histórico/.test(fr) && /−10 % → 80 % SPY \+ 20 % TQQQ; −20 % → 70 % SPY \+ 30 % TQQQ; −30 % → 60 % SPY \+ 40 % TQQQ/.test(fr) && /vuelve a los de PARTIDA/.test(fr), `«Así se lee»: «${fr}»`)
  ok(txt(G.escalonMas(E).pasos[3]) === txt({ pct: 40, pesos: [{ simbolo: 'SPY', peso: 0.6 }, { simbolo: 'TQQQ', peso: 0.4 }] }), '«+ Escalón»: 10 puntos más hondo, con los pesos del último')

  // ── 2 · Ida y vuelta por los ajustes del plan, válido para el motor ──
  {
    const conf = { filas: [{ quien: 'TQQQ', si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: 20 } }, velas: 'diarias' }], cuando: 'pasa' }
    const b = parte({ volver: { cada: 'condicion', puntos: 10, filas: [{ quien: 'SPY', si: { c: 'enMaximoHistorico', p: { margen: 0 } }, velas: 'diarias' }] }, escalones: { ...E, confirma: conf } })
    const a = { ...Pa.AJUSTES_PLAN, sinBloque1: true, bloques: [b] }
    const plan = Pa.planDe(a, null), x = plan.piezas.find(z => z.tipo === 'pesos')
    ok(P.validaPlan(plan).length === 0, `el plan con escalones es válido para el motor (${P.validaPlan(plan).join(' | ')})`)
    ok(J(x.escalones.pasos) === J(E.pasos) && x.escalones.confirma.cuando === 'pasa' && x.escalones.mide.quien === 'SPY', 'los escalones llegan al motor tal cual')
    ok(J(Pa.ajustesDe(plan, null).bloques[0].escalones) === J(x.escalones), 'ida y vuelta por los ajustes')
    ok(/· 3 escalones$/.test(Pa.resumenPesos(b)), `el resumen de la parte lo dice («${Pa.resumenPesos(b)}»)`)
    const sinE = Pa.planDe({ ...a, bloques: [parte()] }, null)
    ok(!('escalones' in sinE.piezas.find(z => z.tipo === 'pesos')), 'sin escalones, la parte no lleva el campo (planes guardados idénticos)')
    const ls = Pa.lineasPlan(a).partes[0].texto
    ok(/cuando SPY cae desde su máximo, cambia de pesos en 3 escalones \(−10 %, −20 %, −30 %\)/.test(ls), `«Así se lee tu plan» nombra los escalones («${ls}»)`)
    const vac = Pa.planDe({ ...a, bloques: [parte({ escalones: { ...E, confirma: { filas: [], cuando: 'pasa' } } })] }, null)
    ok(P.validaPlan(vac).some(t => /falta elegir la condición de «Solo cuando» \(pulsa «\+ condición»\) o elige «Sin esperar a nada»/.test(t)), `«Solo cuando» sin condición: lo dice claro (${P.validaPlan(vac).join(' | ')})`)
  }

  // ── 3 · El montaje ──
  const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
  const EP = require(R + '/components/EscalonesPesos.js').default
  const Segmentos = ({ opciones, valor, onCambia, etiquetaGrupo }) => React.createElement('div', { 'data-segmentos': etiquetaGrupo }, opciones.map(([v, t]) => React.createElement('button', { key: v, 'data-seg': v, 'aria-pressed': valor === v, onClick: () => onCambia(v) }, t)))
  const valores = [{ simbolo: 'LIQUIDEZ', nombre: 'Liquidez' }, { simbolo: 'SPY', nombre: 'S&P 500' }, { simbolo: 'TQQQ', nombre: 'Nasdaq x3' }, { simbolo: 'QLD', nombre: 'Nasdaq x2' }]
  let b = parte()
  const Caja = () => { const [x, setX] = React.useState(b); b = x; return React.createElement(EP, { b: x, n: 1, valores, Segmentos, onCambia: E2 => setX(y => { const z = { ...y }; if (E2) z.escalones = E2; else delete z.escalones; return z }) }) }
  const m = D.monta(React.createElement(Caja), RDC); await D.espera(40)
  const boton = (id) => m.raiz.busca(n => n.getAttribute('data-boton') === id)
  ok(!!boton('anadir-escalones') && !b.escalones, 'sin escalones: solo el botón «+ Escalones de caída»')
  D.pulsa(boton('anadir-escalones')); await D.espera(30)
  ok(b.escalones?.pasos.length === 3 && m.raiz.todos(n => n.hasAttribute('data-escalon')).length === 3, 'al pulsarlo: 3 escalones en pantalla')
  D.pulsa(boton('anadir-escalon')); await D.espera(30)
  ok(b.escalones.pasos.length === 4 && b.escalones.pasos[3].pct === 40, '«+ Escalón» añade el −40 %')
  D.pulsa(m.raiz.todos(n => n.getAttribute('data-boton') === 'quitar-escalon')[3]); await D.espera(30)
  ok(b.escalones.pasos.length === 3, 'la papelera del escalón lo quita')
  D.pulsa(m.raiz.todos(n => n.getAttribute('data-boton') === 'anadir-peso-escalon')[1]); await D.espera(30)
  ok(b.escalones.pasos[1].pesos.length === 3 && b.escalones.pasos[1].pesos[2].peso === 0 && b.escalones.pasos[1].pesos[2].simbolo === '', '«+ símbolo» en el escalón 2 (vacío, con lo que falta para el 100 %: 0)')
  ok(!!m.raiz.busca(n => n.hasAttribute('data-errores-escalones')), 'con un símbolo sin elegir, lo dice en rojo')
  D.pulsa(m.raiz.todos(n => n.getAttribute('data-boton') === 'quitar-peso-escalon')[4]); await D.espera(30)
  ok(b.escalones.pasos[1].pesos.length === 2 && !m.raiz.busca(n => n.hasAttribute('data-errores-escalones')), 'quitarlo deja el escalón bien (sin errores)')
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-seg') === 'si' && /Solo cuando/.test(n.parentNode?.getAttribute?.('data-segmentos') || ''))); await D.espera(40)
  ok(b.escalones.confirma && b.escalones.confirma.cuando === 'pasa' && !!m.raiz.busca(n => n.hasAttribute('data-escalones-confirma')), '«Cuando se cumpla una condición»: aparece «solo cuando» (el día en que pasa a cumplirse)')
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-seg') === 'uno')); await D.espera(30)
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-seg') === 'cada')); await D.espera(30)
  ok(b.escalones.hondo === 'uno' && b.escalones.veces === 'cada', '«Un escalón cada vez» y «Cada vez que vuelva a caer»')
  D.pulsa(boton('rellenar')); await D.espera(30)
  ok(J(b.escalones.pasos) === J(r), '«Rellenar» con lo de por defecto (cada 10 % → 10 puntos de SPY a TQQQ, 3) deja 80/20, 70/30, 60/40')
  D.pulsa(boton('quitar-escalones')); await D.espera(30)
  ok(!b.escalones && !!boton('anadir-escalones'), 'la papelera de arriba quita los escalones')
  m.quita()

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

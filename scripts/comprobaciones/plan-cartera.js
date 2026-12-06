// scripts/comprobaciones/plan-cartera.js — EL PLAN CON UNA SOLA CARTERA (docs/builder.md §325; lib/planes/cartera.js). Las corre comunes.sh.
// Termina en 0 si todo da lo esperado. Solo formato y conversión (el motor no cambia):
// 1 · A MANO: una parte con estrategia al 60 % + una parte Buy&Hold al 40 % con SPY 80 % / TQQQ 20 % → cartera: estrategia 60 %,
//     SPY 0,4 × 0,8 = 32 %, TQQQ 0,4 × 0,2 = 8 % (suma 100 %); aportaciones «según los de partida»; el motor de hoy aún no la calcula.
//     Dos partes Buy&Hold 50 % (SPY 50 % / QQQ 50 %) y 50 % (SPY 100 %) → SPY 25 + 50 = 75 %, QQQ 25 %. Dos estrategias → aviso.
//     Una parte Buy&Hold con «volver a los pesos cada año» (lo de antes) → regla «cada año, reequilibrar».
// 2 · VALIDACIÓN: suma 90 %, símbolo repetido, cartera vacía, estrategia sin valor.
// 3 · IDA Y VUELTA con TUS PLANES GUARDADOS (base local, solo lectura): formato 1 → cartera → formato 1 da EXACTAMENTE el mismo plan
//     (JSON canónico; lo de antes, ya convertido a las reglas únicas como lo abre la pantalla). Así el motor calcula lo mismo.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Math.abs(a - b) < 1e-12

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/planes/cartera.js'), N = require(R + '/lib/planes/normas.js'), L = require(R + '/lib/lotesLab.js')
  const f = require('./estrategias-congeladas.json').filas[0]
  const foto = { id: f.id, name: 'Cruce de medias 50/200', definition: f.definition, params: f.params }
  const base = { tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null, periodo: { desde: '2016-01-01', hasta: '2025-12-31' } }
  const est = (id, peso, activo = 'AAPL') => ({ id, tipo: 'estrategia', estrategia: foto, activo, peso, ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1, velas: 'diarias' })
  const bh = (id, peso, pesos, extra = {}) => ({ id, tipo: 'pesos', peso, pesos, aportaciones: 'ahora', normas: [], ...extra })
  const reparto = { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }

  // 1 · A mano
  {
    const p1 = { ...base, piezas: [est('e', 0.6), bh('b2', 0.4, [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }])], reparto: { ...reparto, dineroLibre: 'tope' } }
    const { plan, avisos } = K.carteraDesdePlan(p1)
    const w = K.pesosPartida(plan)
    ok(plan.formato === 2 && !plan.piezas && !plan.reparto, 'mixta: formato 2, sin partes ni reparto')
    ok(cerca(w['@e'], 0.6) && cerca(w.SPY, 0.32) && cerca(w.TQQQ, 0.08), `mixta: estrategia 60 %, SPY 32 %, TQQQ 8 % (${JSON.stringify(w)})`)
    ok(plan.cartera.aportaciones === 'partida' && avisos.length === 0, 'mixta: aportaciones según los de partida, sin avisos (no hay reglas)')
    ok(K.validaCartera(plan).length === 0, `mixta: la cartera es válida ${JSON.stringify(K.validaCartera(plan))}`)
    ok(K.planDesdeCartera(plan) === null, 'mixta: el motor de hoy todavía no la calcula (null)')
    ok(K.claveDe(plan.cartera.piezas[0]) === '@e' && K.claveDe(plan.cartera.piezas[1]) === 'SPY', 'claves: «@e» para la estrategia, el símbolo para un activo')
  }
  {
    const p1 = { ...base, piezas: [bh('b2', 0.5, [{ simbolo: 'SPY', peso: 0.5 }, { simbolo: 'QQQ', peso: 0.5 }]), bh('b3', 0.5, [{ simbolo: 'SPY', peso: 1 }])], reparto }
    const { plan } = K.carteraDesdePlan(p1), w = K.pesosPartida(plan)
    ok(plan.cartera.piezas.length === 2 && cerca(w.SPY, 0.75) && cerca(w.QQQ, 0.25), `SPY en dos partes: un solo activo con 75 %, QQQ 25 % (${JSON.stringify(w)})`)
  }
  {
    const p1 = { ...base, piezas: [est('e', 0.5), est('b2', 0.5, 'MSFT')], reparto: { ...reparto, dineroLibre: 'tope' } }
    const { plan, avisos } = K.carteraDesdePlan(p1)
    ok(K.estrategiasDe(plan).length === 2 && avisos.includes(K.AVISO_CUENTA_COMUN), 'dos estrategias: dos piezas y el aviso de que cada una tiene su dinero')
  }
  {
    const p1 = { ...base, piezas: [bh('b2', 1, [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }], { normas: undefined, volver: { cada: 'anio' } })], reparto }
    delete p1.piezas[0].normas
    const { plan } = K.carteraDesdePlan(p1), n = plan.cartera.normas
    ok(n.length === 1 && n[0].arma.calendario === 'anio' && n[0].hace.tipo === 'ahora', `«volver cada año» de antes → regla «cada año, reequilibrar» ${JSON.stringify(n.map(x => x.arma))}`)
    ok(plan.cartera.id === 'b2', 'una sola parte Buy&Hold: la cartera recuerda su id')
  }
  {
    const p1 = { ...base, piezas: [{ id: 'c', tipo: 'cartera', regla: {}, peso: 1 }] }
    const r = K.carteraDesdePlan(p1)
    ok(r.plan === null && r.avisos[0] === K.AVISO_TIPO_VIEJO, 'tipo antiguo («cartera» del laboratorio): no se convierte y lo dice')
  }

  // 2 · Validación
  {
    const c = (piezas, extra = {}) => ({ ...base, formato: 2, cartera: { piezas, aportaciones: 'ahora', normas: [], ...extra } })
    const a = (id, simbolo, peso) => ({ id, tipo: 'activo', simbolo, peso })
    const tiene = (plan, t) => K.validaCartera(plan).some(m => m.includes(t))
    ok(tiene(c([a('SPY', 'SPY', 0.5), a('QQQ', 'QQQ', 0.4)]), 'suman 90 %'), 'suma 90 %: lo dice')
    ok(tiene(c([a('SPY', 'SPY', 0.5), a('S2', 'SPY', 0.5)]), 'sale dos veces'), 'símbolo repetido: lo dice')
    ok(tiene(c([]), 'vacía'), 'cartera vacía: lo dice')
    ok(tiene(c([{ ...est('e', 1), activo: '' }]), 'falta elegir el valor'), 'estrategia sin valor: lo dice')
    ok(tiene(c([a('x', '', 1)]), 'falta elegir el activo'), 'activo sin elegir: lo dice')
    ok(K.validaCartera(c([a('SPY', 'SPY', 0.78), a('TQQQ', 'TQQQ', 0.22)])).length === 0, 'SPY 78 % + TQQQ 22 %: válida')
  }

  // 3 · Ida y vuelta con los planes guardados
  {
    const res = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: 'SELECT id, plan FROM public.planes_inversion ORDER BY id' }) })
    const filas = await res.json()
    ok(Array.isArray(filas), `planes guardados leídos de la base (${Array.isArray(filas) ? filas.length : 'error'})`)
    for (const { id, plan } of Array.isArray(filas) ? filas : []) {
      const antes = { ...plan, piezas: plan.piezas.map(x => x.tipo === 'pesos' && x.normas === undefined ? N.piezaConNormas(x) : x) }
      const { plan: cart, avisos } = K.carteraDesdePlan(plan)
      const vuelta = cart && K.planDesdeCartera(cart)
      ok(!!vuelta && L.jsonCanonico(vuelta) === L.jsonCanonico(antes) && avisos.length === 0, `plan ${id}: ida y vuelta idéntica${cart ? ` (${K.piezasCartera(cart).map(p => `${K.claveDe(p)} ${Math.round(p.peso * 1000) / 10} %`).join(', ')})` : ''}`)
    }
  }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo bien.')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

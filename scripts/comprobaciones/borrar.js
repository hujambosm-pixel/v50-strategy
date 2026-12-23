// scripts/comprobaciones/borrar.js — borrar estrategias (docs/builder.md, §60 y §430), MONTADO con estado y efectos (domFalso.js, la base simulada). Las corre comunes.sh. Termina en 0 si todo va bien.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
  salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
  const h = React.createElement
  const BP = require(R + '/components/BuilderPanel.js').default, BPlan = require(R + '/components/BuilderPlan.js').default, Pa = require(R + '/lib/builder/planPantalla.js'), Pl = require(R + '/lib/planes/plan.js'), { reglaDeEstrategia } = require(R + '/lib/buscador.js')
  const est = (id, name) => ({ id, name, definition: EMA, params: { ema: 2 } })
  const ests = [est('e1', 'Con resultados y plan'), est('e2', 'Sin nada')]
  const combi = (l, e = ests[0]) => ({ clave: `${e.id}|${l}`, en_hoy: false, fila: { clave: `${e.id}|${l}`, estrategiaId: e.id, estrategia: e.name, listaId: l, lista: l, tipo: 'limpia', regla: reglaDeEstrategia(e), r: [5, 5, 5], d: [9, 9, 9], sp: { r: [10, 10, 10], d: [5, 5, 5] }, qqq: { r: [12, 12, 12], d: [5, 5, 5] }, azar: null } })
  const planFila = (id, nombre, e) => ({ id, nombre, huella: 'h', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-02T10:00:00Z', plan: Pa.planDe({ ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, ocioso: 'GLD' }, e, nombre) })
  const J = (x, status = 200) => ({ ok: true, status, json: async () => x, text: async () => JSON.stringify(x) })
  const base = (o = {}) => {
    const b = { combis: o.combis || [combi('ndx_todo')], planes: o.planes || [planFila(5, 'Mi plan', ests[0])], borrados: [], escritos: [] }
    globalThis.fetch = async (u, q = {}) => {
      const s = String(u), m = q.method || 'GET'
      if (m === 'DELETE') {
        b.borrados.push(s.replace('https://falso.invalid/rest/v1/', ''))
        if (o.falla && s.includes(o.falla)) return { ok: false, status: 500, json: async () => ({}) }
        if (s.includes('backtesting_combinaciones?clave=like.')) { const e = decodeURIComponent(s.split('like.')[1]).replace('*', ''); b.combis = b.combis.filter(c => !c.clave.startsWith(e)); return J(null, 204) }
        if (s.includes('strategies?id=eq.')) return J([{ id: s.split('eq.')[1] }])
        if (s.includes('ranking_results?strategy_id=eq.')) return J([], 204)   // §291: antes, su ranking de la Watchlist
      }
      if (m !== 'GET' && !s.includes('builder_pestanas')) b.escritos.push(s)
      if (s.includes('builder_pestanas')) return m === 'POST' ? J(null, 201) : J([{ planes: b.planes.map(p => p.id) }])
      if (s.includes('planes_inversion')) return J(b.planes)
      if (s.includes('backtesting_combinaciones')) { if (o.sinLeer) return { ok: false, status: 500, json: async () => ({}) }; return J(b.combis) }
      return J([])
    }
    return b
  }
  const api = async () => ({ ok: false, status: 500, json: async () => ({ error: 'sin motor en esta prueba' }) })
  const props = (x = {}) => ({ estrategias: ests, visible: true, apiFetch: api, abrir: null, ...x })
  const LARGO = 150
  const q = (m, k, v) => m.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  const ventana = (m, id) => m.raiz.conAtributo('data-pregunta', id)[0]

  let b, m, v
  // ── 1 · Borrar una estrategia ──
  b = base({ combis: [combi('ndx_todo'), combi('ndx_vol_10')] }); m = D.monta(h(BP, props()), RDC); await D.espera(LARGO)
  D.pulsa(q(m, 'data-borrar-estrategia', 'e1')); await D.espera(5)
  v = ventana(m, 'borrar-estrategia')
  ok(v?.textContent.includes('¿Borrar la estrategia «Con resultados y plan»?') && v.textContent.includes('Se borran también sus 2 resultados en «Mejores combinaciones».') && v.textContent.includes('1 plan: se queda, con su copia guardada') && v.textContent.includes('Mi plan'), 'la ventana: sus resultados se borran y el plan se queda')
  ok(m.raiz.conAtributo('data-se-queda').length === 1 && !!q(m, 'data-abrir-plan-borrar', 5), 'el plan con «Abrir el plan»')
  ok(q(m, 'data-boton', 'si-borrar-estrategia').textContent === 'Borrar la estrategia', 'el botón dice «Borrar la estrategia»')
  D.pulsa(q(m, 'data-boton', 'cancelar-borrar-estrategia')); await D.espera(5); ok(!b.borrados.length, '«Cancelar»: nada')
  D.pulsa(q(m, 'data-borrar-estrategia', 'e1')); await D.espera(5); D.pulsa(q(m, 'data-abrir-plan-borrar', 5)); await D.espera(LARGO)
  ok(!b.borrados.length && m.raiz.busca(n => n.getAttribute('aria-selected') === 'true')?.getAttribute('data-pestana') === 'g5', '«Abrir el plan»: lo abre y no borra nada'); m.quita(); await D.espera(5)
  b = base({ combis: [combi('ndx_todo'), combi('ndx_vol_10')] }); m = D.monta(h(BP, props()), RDC); await D.espera(LARGO)
  D.pulsa(q(m, 'data-borrar-estrategia', 'e1')); await D.espera(5); D.pulsa(q(m, 'data-boton', 'si-borrar-estrategia')); await D.espera(LARGO)
  ok(b.borrados.join(' ') === 'ranking_results?strategy_id=eq.e1 strategies?id=eq.e1 backtesting_combinaciones?clave=like.e1%7C*' && !b.combis.length, '§291: primero su ranking de la Watchlist, luego la estrategia y luego sus resultados')
  ok(b.planes.length === 1 && !b.escritos.length, 'el plan no se toca')
  ok(!m.raiz.busca(n => n.getAttribute('data-fila-estrategia') === 'e1'), 'y la fila desaparece'); m.quita(); await D.espera(5)
  // Sin resultados ni planes.
  b = base(); m = D.monta(h(BP, props()), RDC); await D.espera(LARGO)
  D.pulsa(q(m, 'data-borrar-estrategia', 'e2')); await D.espera(5); v = ventana(m, 'borrar-estrategia')
  ok(!q(m, 'data-se-borran') && !q(m, 'data-lista-planes'), 'sin resultados ni planes: solo la pregunta'); m.quita(); await D.espera(5)
  // Si fallan sus resultados tras borrarla, lo dice.
  b = base({ falla: 'backtesting_combinaciones?clave=like' }); m = D.monta(h(BP, props()), RDC); await D.espera(LARGO)
  D.pulsa(q(m, 'data-borrar-estrategia', 'e1')); await D.espera(5); D.pulsa(q(m, 'data-boton', 'si-borrar-estrategia')); await D.espera(LARGO)
  ok(ventana(m, 'borrar-estrategia')?.textContent.includes('La estrategia se ha borrado, pero sus resultados no'), 'si sus resultados no se borran: lo dice'); m.quita(); await D.espera(5)

  // ── 2 · Los planes tras borrar la estrategia: el mismo cálculo ──
  const filaP = planFila(5, 'Mi plan', ests[0])
  const calculados = []
  const calcula = async (plan) => { calculados.push(plan); throw new Error('sin motor en esta prueba') }
  const monta = async (lista) => { b = base({ planes: [filaP], combis: [] }); const x = D.monta(h(BPlan, { estrategias: lista, apiFetch: api, planId: 5, deps: { ctx: { url: 'https://falso.invalid', headers: {}, fetch: (...a) => globalThis.fetch(...a) }, calcula } }), RDC); await D.espera(900); return x }
  m = await monta(ests); const conEst = calculados[calculados.length - 1]; m.quita(); await D.espera(5)
  ok(!!conEst, 'el plan se calcula con la estrategia')
  m = await monta([ests[1]]); const sinEst = calculados[calculados.length - 1]
  // §335: el plan se pide como cartera (formato 2); como lo calcula el motor, es el guardado.
  const Pc = require(R + '/lib/planes/cartera.js'), { nombre: _n, ...guardado } = filaP.plan
  ok(await Pl.huellaPlan(Pc.planParaMotor(sinEst)) === await Pl.huellaPlan(guardado), 'tras borrar la estrategia, se calcula el plan guardado: la misma huella')
  ok(await Pl.huellaPlan(sinEst) === await Pl.huellaPlan(conEst), 'y es el mismo que antes de borrarla')
  ok(m.raiz.conAtributo('data-ruta', 'plan')[0]?.textContent === filaP.nombre && !m.raiz.conAtributo('data-ruta', 'estrategia').length && !q(m, 'data-boton', 'abrir-estrategia'), `§139: la ruta dice el plan («${m.raiz.conAtributo('data-ruta', 'plan')[0]?.textContent}»), sin «Abrir la estrategia» (está borrada)`)
  D.pulsa(m.raiz.conAtributo('data-fila-pieza')[0]); await D.espera(LARGO)   // §335: la pieza de la estrategia, abierta
  ok((m.raiz.conAtributo('data-boton', 'elige-estrategia')[0]?.textContent || '').startsWith('Con resultados y plan(estrategia borrada · copia guardada)'), 'el selector de la estrategia dice lo mismo (§175: nombre y, al lado, la etiqueta)')
  ok(!q(m, 'data-boton', 'guardar-cambios') && !q(m, 'data-boton', 'descartar'), 'sin cambios por guardar')
  ok(!q(m, 'data-boton', 'ver-prueba') && !q(m, 'data-boton', 'paso2'), 'sin «Probarla ahora» ni «Volver al paso 2»')
  ok(!m.raiz.busca(n => n.nodeName === 'BUTTON' && n.getAttribute('data-paso') === '2'), 'el paso 2 no se pulsa')
  ok(b.escritos.length === 0, 'mirarlo no escribe nada'); m.quita(); await D.espera(5)

  console.log(fallos ? `borrar: ${fallos} fallos` : 'borrar: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.log('✗', e.stack || e.message || e); process.exit(1) })

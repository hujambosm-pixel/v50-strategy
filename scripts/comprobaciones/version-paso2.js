// scripts/comprobaciones/version-paso2.js — guardar una estrategia (siempre sobre la misma, §430), la guardia del paso 1 al ir a una tesis y cuándo avisa el plan (docs/builder.md, §63). Montado con estado y efectos (domFalso.js, la base simulada). Las corre comunes.sh. Termina en 0 si todo va bien.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
  salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client')), h = React.createElement
  const Ed = require(R + '/components/BuilderEditor.js'), BP = require(R + '/components/BuilderPanel.js').default, { reglaDeEstrategia } = require(R + '/lib/buscador.js')
  const fila = { id: 'e1', name: 'Mi EMA', description: 'una', definition: { ...EMA, nombre: 'Mi EMA', descripcion: 'una' }, params: { ema: 20, intervalo: 'diario' } }
  // ── 2 · Guardar, montado de verdad ──
  const J = (x, status = 200) => ({ ok: true, status, json: async () => x, text: async () => JSON.stringify(x) })
  const base = (combis = [], o = {}) => { const b = { combis, leidas: [] }
    globalThis.fetch = async (u) => { const s = String(u)
      if (s.includes('backtesting_combinaciones')) { b.leidas.push(s); if (o.falla) return { ok: false, status: 500, json: async () => ({}) }; return J(b.combis) }
      if (s.includes('tesis_inversion')) return J(o.tesis || [])
      return J([]) }
    return b }
  const servidor = (o = {}) => { const a = []; const f = async (u, q = {}) => { if (u === '/api/strategies') { a.push({ metodo: q.method, cuerpo: JSON.parse(q.body) }); if (o.falla) return { ok: false, status: 500, json: async () => ({ error: 'falla la base' }) }; return { ok: true, status: 200, json: async () => ({ id: q.method === 'POST' ? 'e2' : JSON.parse(q.body).id }) } } return { ok: false, status: 404, json: async () => ({}) } }; f.llamadas = a; return f }
  const q = (m, k, v) => m.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  const LARGO = 300
  // Esperar a lo que se busca, no un tiempo fijo (el equipo puede ir cargado): cada 5 ms, 20 s como máximo; el ok() de después da el veredicto.
  const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }
  const est = (o = {}) => ({ def: fila.definition, valores: { ema: 20, intervalo: 'diario' }, nombre: 'Mi EMA', descripcion: 'una', ...o })
  const montaEd = async (estadoInicial, api, extra = {}) => { const guardadas = []; const m = D.monta(h(Ed.default, { fila, estrategias: [fila], apiFetch: api, estadoInicial, onGuardada: (x, i) => guardadas.push([x, i]), ...extra }), RDC); await D.espera(LARGO); m.guardadas = guardadas; return m }
  const copiaFila = JSON.stringify(fila)

  const combi = { clave: 'e1|ndx_todo', en_hoy: false, fila: { clave: 'e1|ndx_todo', estrategiaId: 'e1', estrategia: 'Mi EMA', listaId: 'ndx_todo', lista: 'Nasdaq', tipo: 'limpia', regla: reglaDeEstrategia(fila), r: [12, 13, 14], d: [9, 9, 9], sp: { r: [10, 10, 10], d: [5, 5, 5] }, qqq: { r: [12, 12, 12], d: [5, 5, 5] }, azar: null } }
  // Junto a la versión, cómo le va en tus listas; sin resultados, «sin validar todavía»; si no se pueden leer, nada.
  const refC = { clave: 'buyhold|ndx_todo', en_hoy: false, fila: { ...combi.fila, clave: 'buyhold|ndx_todo', estrategiaId: 'buyhold', r: [11, 11, 11] } }
  let b = base([combi, refC]), api = servidor(), m = await montaEd(est(), api), l
  ok(m.raiz.textContent.includes('Versión 1 · No está claro en ') && !m.raiz.textContent.includes('sin probar'), 'junto a la versión, el resumen de tus listas'); m.quita(); await D.espera(5)
  b = base(); m = await montaEd(est(), api); ok(m.raiz.textContent.includes('Versión 1 · sin validar todavía'), 'sin resultados: «sin validar todavía»'); m.quita(); await D.espera(5)
  b = base([], { falla: true }); m = await montaEd(est(), api); ok(m.raiz.textContent.includes('Versión 1') && !m.raiz.textContent.includes('sin validar todavía'), 'si no se pueden leer: solo la versión'); m.quita(); await D.espera(5)

  b = base([combi]); api = servidor(); m = await montaEd(est({ nombre: 'Otro nombre', descripcion: 'otra' }), api)
  D.pulsa(q(m, 'data-boton', 'guardar-valores')); await D.espera(LARGO)
  l = api.llamadas
  ok(l.length === 1 && l[0].metodo === 'PUT' && l[0].cuerpo.id === 'e1' && l[0].cuerpo.name === 'Otro nombre' && l[0].cuerpo.params.ema === 20, 'cambiar nombre y descripción: PUT sobre la misma')
  m.quita(); await D.espera(5)

  b = base([combi]); api = servidor(); m = await montaEd(est({ valores: { ema: 50, intervalo: 'diario' } }), api)
  D.pulsa(q(m, 'data-boton', 'guardar-valores')); await D.espera(LARGO)
  ok(api.llamadas[0]?.metodo === 'PUT' && api.llamadas[0].cuerpo.id === 'e1' && api.llamadas[0].cuerpo.name === 'Mi EMA', 'cambiar la regla se guarda sobre la misma, también con resultados')
  m.quita(); await D.espera(5)

  // Nueva o copia, sin id: no pide nada.
  b = base([combi]); m = await montaEd(null, servidor(), { fila: { ...fila, id: null, name: 'Copia', copiaDe: 'Mi EMA' } })
  ok(b.leidas.length === 0, 'una copia sin guardar no pide resultados'); m.quita(); await D.espera(5)

  // ── 3 · La guardia del paso 1, con el Builder de verdad ──
  const tesis = [{ id: 7, titulo: 'Mi tesis', relacionados: [{ tipo: 'estrategia', id: 'e1' }], created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-01T10:00:00Z', revisada_en: null }]
  const nombre = (x) => x.raiz.busca(n => n.getAttribute('id') === 'nombre-estrategia')
  const abre = async (apiX, o = {}) => { b = base([], { tesis, ...o }); const a = []; const x = D.monta(h(BP, { estrategias: [fila], visible: true, apiFetch: apiX, vistaInicial: { editor: fila }, onAbrirTesis: id => a.push(id), onGuardada: () => {} }), RDC); await D.espera(LARGO); x.abiertas = a; return x }
  m = await abre(servidor())
  ok(!!q(m, 'data-enlace-tesis', 7), 'el paso 1 enseña su tesis')
  D.pulsa(q(m, 'data-enlace-tesis', 7)); await D.espera(10)
  ok(m.abiertas.join() === '7' && !q(m, 'data-pregunta', 'sin-guardar'), 'sin cambios: va a la tesis, sin preguntar'); m.quita(); await D.espera(5)

  m = await abre(servidor()); D.escribe(nombre(m), 'Otro'); await D.espera(10)
  D.pulsa(q(m, 'data-enlace-tesis', 7)); await D.espera(10)
  const ven = q(m, 'data-pregunta', 'sin-guardar')
  ok(!!ven && m.abiertas.length === 0 && ven.textContent.includes('Tienes cambios sin guardar en «Otro»') && !!q(m, 'data-salida', 'guardar') && !!q(m, 'data-salida', 'salir') && !!q(m, 'data-salida', 'cancelar'), 'con cambios: la ventana propia, Guardar / Salir sin guardar / Cancelar, y no se va')
  D.pulsa(q(m, 'data-salida', 'cancelar')); await D.espera(10)
  ok(!q(m, 'data-pregunta', 'sin-guardar') && m.abiertas.length === 0 && nombre(m).value === 'Otro', '«Cancelar»: sigue ahí, con lo escrito')
  D.pulsa(q(m, 'data-enlace-tesis', 7)); await D.espera(10); D.pulsa(q(m, 'data-salida', 'salir')); await D.espera(LARGO)
  ok(m.abiertas.join() === '7' && nombre(m).value === 'Mi EMA', '«Salir sin guardar»: va a la tesis y vuelve a lo guardado'); m.quita(); await D.espera(5)

  api = servidor(); m = await abre(api); D.escribe(nombre(m), 'Otro'); await D.espera(10)
  D.pulsa(q(m, 'data-enlace-tesis', 7)); await D.espera(10); D.pulsa(q(m, 'data-salida', 'guardar')); await D.espera(LARGO)
  ok(api.llamadas.length === 1 && api.llamadas[0].metodo === 'PUT' && api.llamadas[0].cuerpo.name === 'Otro' && m.abiertas.join() === '7', '«Guardar» (solo el nombre): PUT sobre la misma y va a la tesis'); m.quita(); await D.espera(5)

  api = servidor({ falla: true }); m = await abre(api); D.escribe(nombre(m), 'Otro'); await D.espera(10)
  D.pulsa(q(m, 'data-enlace-tesis', 7)); await D.espera(10); D.pulsa(q(m, 'data-salida', 'guardar')); await D.espera(LARGO)
  ok(m.abiertas.length === 0 && q(m, 'data-pregunta', 'sin-guardar')?.textContent.includes('falla la base'), 'si «Guardar» falla: lo dice, sigue la ventana y no se va'); m.quita(); await D.espera(5)

  // §72: el menú, el logo y «Salir» preguntan por el ref «salida»; la ruta de arriba y los pasos, también.
  const abreS = async (apiX) => { b = base([], { tesis }); const salida = { current: null }; const x = D.monta(h(BP, { estrategias: [fila], salida, visible: true, apiFetch: apiX, vistaInicial: { editor: fila }, onAbrirTesis: () => {}, onGuardada: () => {} }), RDC); await D.espera(LARGO); x.salida = salida; return x }
  const enPaso1 = (x) => !!nombre(x)
  const escribeS = async (x, v) => { const antes = x.salida.current; D.escribe(nombre(x), v); await hasta(() => x.salida.current !== antes && nombre(x).value === v) }
  m = await abreS(servidor()); let fuera = 0
  ok(typeof m.salida.current === 'function' && m.salida.current(() => { fuera++ }) === false && fuera === 0 && !q(m, 'data-pregunta', 'sin-guardar'), 'menú o logo sin cambios: no pregunta; la página sigue')
  await escribeS(m, 'Otro')
  ok(m.salida.current(() => { fuera++ }) === true, 'con cambios, la página no sale: pregunta el paso 1'); await hasta(() => !!q(m, 'data-pregunta', 'sin-guardar'))
  ok(!!q(m, 'data-pregunta', 'sin-guardar') && fuera === 0, 'sale la ventana y no se va')
  D.pulsa(q(m, 'data-salida', 'cancelar')); await D.espera(10)
  ok(fuera === 0 && nombre(m).value === 'Otro', '«Cancelar»: sigue ahí, con lo escrito')
  m.salida.current(() => { fuera++ }); await hasta(() => !!q(m, 'data-salida', 'salir')); D.pulsa(q(m, 'data-salida', 'salir')); await D.espera(LARGO)
  ok(fuera === 1 && nombre(m).value === 'Mi EMA', '«Salir sin guardar»: se va y vuelve a lo guardado'); m.quita(); await D.espera(5)
  ok(m.salida.current === null, 'al cerrar el paso 1, el ref queda libre')
  api = servidor(); m = await abreS(api); fuera = 0; await escribeS(m, 'Otro')
  m.salida.current(() => { fuera++ }); await hasta(() => !!q(m, 'data-salida', 'guardar')); D.pulsa(q(m, 'data-salida', 'guardar')); await D.espera(LARGO)
  ok(fuera === 1 && api.llamadas.length === 1 && api.llamadas[0].cuerpo.name === 'Otro', '«Guardar»: guarda y se va'); m.quita(); await D.espera(5)
  m = await abreS(servidor()); D.escribe(nombre(m), 'Otro'); await D.espera(10)
  D.pulsa(q(m, 'data-ruta', 'mi-trabajo')); await D.espera(10)
  ok(!!q(m, 'data-pregunta', 'sin-guardar') && enPaso1(m), '«Mi trabajo» de la ruta con cambios: pregunta y no se va')
  D.pulsa(q(m, 'data-salida', 'salir')); await D.espera(LARGO)
  ok(!enPaso1(m) && !!q(m, 'data-buscar', 'mi-trabajo'), '«Salir sin guardar»: va a Mi trabajo'); m.quita(); await D.espera(5)
  m = await abreS(servidor()); D.pulsa(q(m, 'data-ruta', 'mi-trabajo')); await D.espera(LARGO)
  ok(!enPaso1(m) && !q(m, 'data-pregunta', 'sin-guardar'), '«Mi trabajo» sin cambios: va sin preguntar'); m.quita(); await D.espera(5)
  // §139: el título es el nombre; ruta «Estrategias ›»; dos pasos; «Usar en un plan» con la misma guardia de cambios sin guardar.
  m = await abreS(servidor()); const botones = (x) => x.raiz.todos(n => n.nodeName === 'BUTTON').map(n => n.textContent)
  ok(nombre(m)?.nodeName === 'INPUT' && nombre(m).value === 'Mi EMA' && !q(m, 'data-tarjeta', 'nombre') && !m.raiz.textContent.includes('Paso 1 · Crear la estrategia'), '§139: el título es el nombre, sin caja aparte ni «Paso 1 · Crear la estrategia»')
  ok(!!q(m, 'data-paso', 2) && !q(m, 'data-paso', 3) && q(m, 'data-ruta', 'mi-trabajo')?.textContent === 'Estrategias' && !q(m, 'data-ruta', 'builder'), '§139: ruta «Estrategias ›» y dos pasos, sin el 3')
  ok(['Descartar cambios', 'Guardar', 'Guardar y validar ›', 'Usar en un plan'].every(t => botones(m).includes(t)) && !botones(m).some(t => /Volver a los guardados|Guardar en la estrategia|pasar al paso 2|Guía: cómo/.test(t)), `§139: los botones con su nombre nuevo y la guía fuera del paso 1`)
  D.escribe(nombre(m), 'Otro'); await D.espera(10); D.pulsa(q(m, 'data-boton', 'usar-en-plan')); await D.espera(10)
  ok(!!q(m, 'data-pregunta', 'sin-guardar') && enPaso1(m), '§139: «Usar en un plan» con cambios: pregunta y no se va')
  D.pulsa(q(m, 'data-salida', 'salir')); await D.espera(LARGO)
  ok(!enPaso1(m) && !!q(m, 'data-pantalla', 'plan') && q(m, 'data-ruta', 'mi-trabajo')?.textContent === 'Planes' && !q(m, 'data-paso', 1), '§139: «Salir sin guardar»: abre el plan, con la ruta «Planes ›» y sin pasos'); m.quita(); await D.espera(5)
  m = await abreS(servidor()); D.escribe(nombre(m), 'Otro'); await D.espera(10)
  D.pulsa(q(m, 'data-paso', 2)); await D.espera(10)
  ok(!!q(m, 'data-pregunta', 'sin-guardar') && enPaso1(m), 'el paso 2 de arriba con cambios: pregunta y no se va')
  D.pulsa(q(m, 'data-salida', 'cancelar')); await D.espera(10); m.quita(); await D.espera(5)
  // Cambiar la regla y «Guardar» desde los pasos: guarda la misma y sigue con ella.
  b = base([], { tesis }); let aPaso2 = null
  m = await montaEd(est({ valores: { ema: 50, intervalo: 'diario' } }), api = servidor(), { onPaso2: (f) => { aPaso2 = f }, onPaso3: () => {} })
  D.pulsa(q(m, 'data-paso', 2)); await D.espera(10); D.pulsa(q(m, 'data-salida', 'guardar')); await D.espera(LARGO)
  ok(api.llamadas[0]?.metodo === 'PUT' && aPaso2?.id === 'e1' && aPaso2?.params.ema === 50, 'desde los pasos, «Guardar» con otra regla guarda la misma y sigue con ella'); m.quita(); await D.espera(5)

  // ── 5 · El aviso del plan compara solo la regla y los textos de ejemplo (§68) ──
  const { comparaEstrategia } = require(R + '/lib/builder/planesGuardados.js')
  const planCon = (f) => ({ piezas: [{ tipo: 'estrategia', estrategia: f }] }), plan = planCon({ id: fila.id, name: fila.name, definition: fila.definition, params: fila.params }), copiaPlan = JSON.stringify(plan)
  const cambia = async (x) => (await comparaEstrategia(plan, [{ ...fila, ...x }])).cambiada
  ok(await cambia({}) === false, 'plan: sin cambios, sin aviso')
  ok(await cambia({ name: 'Otro nombre' }) === false && await cambia({ description: 'otra' }) === false && await cambia({ definition: { ...fila.definition, nombre: 'Otro', descripcion: 'otra' } }) === false, 'plan: otro nombre u otra descripción, sin aviso')
  ok(await cambia({ params: { ema: 30, intervalo: 'diario' } }) === true && await cambia({ definition: { ...fila.definition, stops: [{ id: 'inicial', pct: 5, tipo: 'porcentaje', motivo: 'stop' }] } }) === true, 'plan: otra regla (un número o un stop), con aviso')
  ok((await comparaEstrategia(plan, [])).borrada === true, 'plan: estrategia borrada, como siempre')
  ok((await comparaEstrategia({ piezas: [{ id: 'b2', tipo: 'pesos' }] }, [])).borrada === false, '§285: un plan solo Buy&Hold (sin estrategia) no avisa de «estrategia borrada»')
  ok(JSON.stringify(plan) === copiaPlan, 'la copia guardada en el plan no cambia')
  const fuentes = ['components/BuilderCodigo.js', 'components/BuilderEditor.js', 'components/TesisEnlace.js', 'lib/builder/enlaces.js', 'lib/builder/misListas.js', 'lib/builder/planPantalla.js', 'lib/tesis.js'].map(a => require('fs').readFileSync(path.join(R, a), 'utf8')).join('\n')
  for (const x of ['«V50 EMA10/11»', '«SuperTrend 10/3»', '«Growth investing»', '«EMA20»', '«EMA20 con', '«EMA20 en AAPL', 'EMA20 en AAPL compra', 'Copia editor 23', 'laboratorios de la prueba']) ok(!fuentes.includes(x), `ya no sale ${x}`)

  console.log(fallos ? `version-paso2: ${fallos} fallos` : 'version-paso2: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.log('✗', e.stack || e.message || e); process.exit(1) })

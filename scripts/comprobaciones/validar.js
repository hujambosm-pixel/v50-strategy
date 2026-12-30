// scripts/comprobaciones/validar.js — «Validar»: cómo le va a una estrategia en tus listas (docs/builder.md §429). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const B = require(R + '/lib/buscador.js'), M = require(R + '/lib/builder/misListas.js'), V = require(R + '/components/BuilderValidar.js'), { vistaNueva } = require(R + '/lib/screener/vista.js')
  const React = require('react'), { createRoot } = require('react-dom/client')
  const espera = async (g) => { for (let k = 0; k < 400; k++) { const x = g(); if (x) return x; await new Promise(r => setTimeout(r, 25)) } return null }
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } } }, stops: [{ id: 'inicial', tipo: 'porcentaje', pct: 5, motivo: 'stop' }],
    salidas: [{ id: 'media', tipo: 'condicion', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'debajo' } }, precio: 'apertura', motivo: 'media' }], parametros: { version: 1, lista: [] } }
  const e1 = { id: 'e1', name: 'P', definition: DEF, params: {} }, e2 = { ...e1, id: 'e2', name: 'Q' }, vista = vistaNueva({ on: ['roce'] })
  const curva = [['2016-01-01', 1], ['2020-12-31', 2], ['2025-12-31', 4]], aj = { posiciones: 10, capital: 10000, comisiones: { compra: 0.36, venta: 0, porcentaje: 0 } }
  const cifras = (r, pct = null) => ({ r, d: [10, 20, 20], c: curva, sp: { r: [10, 10, 10], d: [5, 5, 5], c: curva }, qqq: { r: [12, 12, 12], d: [5, 5, 5], c: curva }, azar: pct && { pct, n: 200, mediana: [8, 8, 9] }, valores: 3, ops: 40, invertido: 50 })
  const fila = (e, listaId, tipo, r, pct, m = {}) => ({ ...cifras(r, pct), clave: `${e.id}|${listaId}`, estrategiaId: e.id, estrategia: e.name, listaId, lista: listaId, tipo, motor: B.MOTOR, regla: B.reglaDeEstrategia(e), ajustes: aj, cuando: '2026-12-23T10:00:00Z', ...m })

  // 1 · El resumen
  const pro = fila(e1, 'vista:7', 'casi', [11, 13, 12], [50, 50, 60]), no = fila(e1, 'ndx_todo', 'limpia', [5, 5, 5]), dem = fila(e1, 'ndx_todo', 'limpia', [12, 13, 14], [96, 97, 99]), hoy = fila(e1, 'lista:a', 'hoy', [40, 40, 40])
  const man = (id, tipo, r) => fila(B.MANTENER, id, tipo, r), RF = [man('vista:7', 'casi', [10.5, 12.5, 11.5]), man('ndx_todo', 'limpia', [11, 11, 11]), man('vista:0', 'casi', [9, 9, 9])], T = (...f) => B.resumenDe([...f, ...RF], e1)?.texto ?? null
  ok(T(pro, no, hoy) === 'No está claro en 1 de 2 listas' && T(pro, dem) === 'Úsala en 1 de 2 listas' && T(no) === 'Mejor mantén la lista en 1 de 1 lista' && T(hoy) === 'Solo en listas hechas hoy' && T() === null, `el resumen: «${T(pro, no, hoy)}», «${T(pro, dem)}», «${T(no)}», «${T(hoy)}»`)
  ok(T(fila(e2, 'ndx_todo', 'limpia', [12, 13, 14], [96, 97, 99])) === null && T({ ...pro, regla: 'otra' }) === null, 'no cuentan las de otra estrategia ni las calculadas con otra regla')
  { const v3 = fila(e1, 'vista:3', 'casi', [5, 5, 5]), v7 = fila(e1, 'vista:7', 'casi', [5, 5, 5]), t = { ...fila(e1, 'vista:0', 'casi', [15, 15, 15], [50, 50, 50]), reglaLista: B.TODO.regla }, ms = [man('vista:3', 'casi', [8, 8, 8])]
    ok(T(pro, v3, t, ...ms) === 'No está claro en 1 de 2 listas' && T(v3, t, ...ms) === 'Busca otra lista en 1 de 1 lista' && T(v3, ...ms) === 'Descártala en 1 de 1 lista' && T(pro, dem, t) === 'Úsala en 1 de 2 listas', '§488: «Busca otra lista» por culpa de la lista no tapa un resultado mejor')
    const F8 = Object.fromEntries([...RF, ...ms, pro, v3, t].map(x => [x.clave, x])); ok(B.ordenaFilas([v3, pro], F8).map(x => x.listaId).join() === 'vista:7,vista:3', 'y en la tabla va detrás') }
  const lista = async (combis) => (await M.construyeMisEstrategias({ estrategias: [e1], planes: [], combis }))[0]
  const con = await lista({ a: pro, ...RF }), sin = await lista({}), nose = await lista(null)
  ok(con.listas.clave === 'duda' && con.toca.texto === 'Usar en un plan' && sin.listas === null && sin.toca.texto === 'Validarla' && nose.listas === undefined, 'la lista de Estrategias: con resultado, usarla en un plan; sin él, validarla; si la base falla, no dice «sin calcular»')

  // 2 · La pantalla
  B.INDICES_LISTA.length = 1   // §463: la pantalla se comprueba con una sola lista de índice
  let BD = { ...Object.fromEntries(RF.filter(x => x.listaId !== 'ndx_todo').map(x => [x.clave, { ...x, ajustes: { ...aj, posiciones: null }, reglaLista: x.listaId === 'vista:0' ? B.TODO.regla : B.reglaDeVista(vista) }])), 'e1|vista:7': { ...pro, reglaLista: B.reglaDeVista(vista) }, 'e2|ndx_todo': fila(e2, 'ndx_todo', 'limpia', [5, 5, 5]) }, falla = false
  const pedidas = [], base = () => ({ url: 'u', headers: {}, fetch: async (u, o = {}) => {
    const J = (x) => ({ ok: true, status: 200, json: async () => x })
    if (/backtesting_combinaciones/.test(u)) { if (falla) return { ok: false, status: 500, json: async () => ({ message: 'caída' }) }
      if (o.method === 'POST') { for (const x of JSON.parse(o.body)) BD[x.clave] = x.fila; return J(null) }
      return J(Object.entries(BD).map(([clave, f]) => ({ clave, fila: f, en_hoy: false }))) }
    if (/screener_vistas/.test(u)) return J([{ id: 7, nombre: 'W', vista }])
    return J(/miembros/.test(u) ? [{ simbolo: 'AAA', simbolo_yahoo: 'AAA', nombre: 'A', desde: '2010-01-01', hasta: null, excluido_motivo: null }] : [{ simbolo: 'AAA' }]) } })
  // §488: «con todas las empresas» pide la lista a /api/replay-vista; aquí falla a propósito: lo demás se calcula igual.
  const api = async (u, o) => { if (u === '/api/replay-vista') return { ok: false, status: 500, json: async () => ({ error: 'sin fotos' }) }; pedidas.push([u, JSON.parse(o.body)]); return { ok: true, status: 200, json: async () => cifras([12, 13, 14], [96, 97, 99]) } }, idas = []
  const monta = async (p = {}) => { const c = document.createElement('div'); document.body.appendChild(c); createRoot(c).render(React.createElement(V.default, { estrategias: [e1, e2, { id: 'c', name: 'De código', code_js: 'x' }], estrategiaId: 'e1', datosLista: { watchlist: [], wlLists: [] },
    ajustesCombi: { capital: 10000, comisiones: aj.comisiones }, apiFetch: api, deps: { ctx: base, almacen: { getItem: () => null, setItem() {} } }, onAntigua: id => idas.push('antigua ' + id), onCombinaciones: () => idas.push('combinaciones'), ...p })); return c }
  const c = await monta(); await espera(() => c.conAtributo('data-sin-calcular').length)
  ok(c.conAtributo('data-lista-validar').map(x => x.getAttribute('data-lista-validar')).join() === 'vista:7' && c.conAtributo('data-sin-calcular')[0].getAttribute('data-sin-calcular') === 'ndx_todo' && c.conAtributo('data-resumen-listas')[0].textContent === 'No está claro en 1 de 1 lista', 'sus listas: la calculada y la que falta; las de otra estrategia no salen')
  ok(/no lo bastante/.test(c.conAtributo('data-frase')[0].textContent) && /Falta 1 lista por calcular/.test(c.conAtributo('data-frase')[0].textContent) && c.conAtributo('data-azar-validar')[0].textContent === '+3,0' && c.conAtributo('data-detalle-buscador').length === 1 && !c.conAtributo('data-abrir-comparar').length, 'la frase en claro, frente al azar (12 − 9 = +3,0) y el detalle')
  D.pulsa(c.conAtributo('data-boton', 'calcular-listas')[0]); await espera(() => BD['e1|ndx_todo'] && c.conAtributo('data-lista-validar').length === 2)
  const ref0 = pedidas.shift(); ok(!pedidas.some(x => x[1].buscador.mantener) && ref0[1].buscador.mantener === true && BD['buyhold|ndx_todo'] && c.conAtributo('data-frente-lista').some(x => x.textContent === '0,0'), 'calcula también el Buy&Hold de esa lista, y sale «Frente a la lista»')
  ok(pedidas.length === 1 && pedidas[0][0] === '/api/multibacktest' && pedidas[0][1].strategyId === 'e1' && pedidas[0][1].buscador.semilla === 'e1|ndx_todo' && pedidas[0][1].buscador.copias === B.COPIAS && pedidas[0][1].comisiones.compra === 0.36, '«Calcular» pide solo la que falta, igual que «Mejores combinaciones»')
  await espera(() => !c.conAtributo('data-parar').length)
  ok(BD['e1|ndx_todo'].regla === B.reglaDeEstrategia(e1) && c.conAtributo('data-resumen-listas')[0].textContent === 'No está claro en 1 de 2 listas' && !c.conAtributo('data-boton', 'calcular-listas').length, 'se guarda en la misma tabla, cambia el resumen y ya no queda nada por calcular')
  ok(!c.conAtributo('data-prueba-antigua').length, '§430: sin restos de la prueba con un solo valor'); D.pulsa(c.conAtributo('data-ir-combinaciones')[0]); ok(idas.join() === 'combinaciones', 'el enlace a «Mejores combinaciones»')
  const c2 = await monta({ estrategias: [{ ...e1, definition: { ...DEF, stops: [] } }] }); await espera(() => c2.conAtributo('data-boton', 'calcular-listas').length && c2.conAtributo('data-antigua').length === 2)
  ok(c2.conAtributo('data-antigua').length === 2 && !c2.conAtributo('data-resumen-listas').length && /Calcular 2 listas/.test(c2.textContent), 'si la regla cambia: las dos con ⚠, sin resumen, y se pueden rehacer')
  // §462: aviso arriba y «Volver a calcular» en cada fila vieja; al pulsarlo, solo esa, con la regla de ahora.
  ok(c2.conAtributo('data-aviso-antiguas').length === 1 && /ha cambiado/.test(c2.conAtributo('data-aviso-antiguas')[0].textContent) && c2.conAtributo('data-recalcular-una').length === 2 && !/Todavía no se ha calculado/.test(c2.conAtributo('data-frase')[0].textContent) && !c.conAtributo('data-aviso-antiguas').length && !c.conAtributo('data-recalcular-una').length, 'si la regla cambia, lo avisa arriba y cada fila lleva su botón; si no cambia, ni aviso ni botón')
  const BD0 = { ...BD }, nP = pedidas.length; D.pulsa(c2.conAtributo('data-recalcular-una', 'ndx_todo')[0]); await espera(() => c2.conAtributo('data-recalcular-una').length === 1 && !c2.conAtributo('data-parar').length)
  ok(pedidas.length === nP + 1 && BD['e1|ndx_todo'].regla !== B.reglaDeEstrategia(e1) && c2.conAtributo('data-recalcular-una')[0]?.getAttribute('data-recalcular-una') === 'vista:7', '«Volver a calcular» rehace solo esa lista y deja de estar marcada')
  BD = BD0
  delete BD['e1|ndx_todo']; const c4 = await monta(); await espera(() => c4.conAtributo('data-calcular-una').length); const antes = pedidas.length
  D.pulsa(c4.conAtributo('data-calcular-una', 'ndx_todo')[0]); await espera(() => BD['e1|ndx_todo'])
  ok(pedidas.length === antes + 1 && !!BD['e1|ndx_todo'], 'cada lista sin calcular tiene su «Calcular»')
  // §488: ¿ayuda la lista? Sin la fila con todas las empresas, el botón; con ella, la respuesta y las barras.
  { const c8 = await monta(); await espera(() => c8.conAtributo('data-lista-validar').length === 2); D.pulsa(c8.conAtributo('data-lista-validar', 'vista:7')[0]); await espera(() => /^P/.test(c8.conAtributo('data-detalle-buscador')[0].textContent) && c8.conAtributo('data-calcular-todas').length)
    const q = (x) => x.conAtributo('data-pregunta', 'ayuda')[0]
    ok(q(c8).getAttribute('data-respuesta') === '' && /Falta calcular la misma estrategia con todas las empresas/.test(q(c8).textContent) && c8.conAtributo('data-pregunta').length === 4, 'sin la referencia, lo dice y ofrece calcularla')
    BD['e1|vista:0'] = fila(e1, 'vista:0', 'casi', [8, 9, 8.5], null, { reglaLista: B.TODO.regla }); const c9 = await monta(); await espera(() => c9.conAtributo('data-lista-validar').length === 2); D.pulsa(c9.conAtributo('data-lista-validar', 'vista:7')[0]); await espera(() => q(c9)?.getAttribute('data-respuesta') === '2')
    ok(q(c9).getAttribute('data-respuesta') === '2' && q(c9).conAtributo('data-barra').map(x => x.getAttribute('data-barra')).join() === 'Con esta lista,Con todas las empresas,S&P 500' && !c9.conAtributo('data-lista-validar', 'vista:0').length, 'con ella: ayuda (11 y 13 frente a 8 y 9), y esa fila no sale en la tabla'); delete BD['e1|vista:0'] }
  // §447: las dos pestañas y la lista de «Optimización»
  const c5 = await monta(); await espera(() => c5.conAtributo('data-optimizar').length === 2); D.pulsa(c5.conAtributo('data-optimizar', 'ndx_todo')[0]); await espera(() => c5.conAtributo('data-calcular-opt').length)
  const pest = () => c5.conAtributo('data-pestana-validar').find(x => x.getAttribute('aria-selected') === 'true').getAttribute('data-pestana-validar')
  ok(pest() === 'opt' && /Nasdaq-100/.test(c5.conAtributo('data-boton-desplegable', 'lista-opt')[0].textContent), '«Optimizar ›» abre la pestaña con esa lista')
  D.pulsa(c5.conAtributo('data-boton-desplegable', 'lista-opt')[0]); await espera(() => document.body.conAtributo('data-opcion').length); const op = document.body.conAtributo('data-opcion')
  ok(op.length === 2 && op.some(x => /12,0 % al año/.test(x.textContent)), 'el desplegable enseña tus listas con lo que gana cada una'); D.pulsa(op.find(x => x.getAttribute('data-opcion') === 'vista:7')); await espera(() => /W/.test(c5.conAtributo('data-boton-desplegable', 'lista-opt')[0].textContent))
  ok(/W/.test(c5.conAtributo('data-boton-desplegable', 'lista-opt')[0].textContent), 'y al elegir otra, cambia'); D.pulsa(c5.conAtributo('data-pestana-validar', 'listas')[0]); await espera(() => pest() === 'listas'); ok(pest() === 'listas', 'se vuelve a la tabla')
  // §452: «Mejor mantén la lista» → un plan nuevo con «Buy&Hold» y esa vista
  { const bh = { id: 'bh', name: 'Buy&Hold', params: {}, definition: { tipo: 'editor', motor: 1, formato: 1, nombre: 'B', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'siempre', p: {} } }, stops: [], salidas: [] } }, us = []; BD['e2|vista:7'] = fila(e2, 'vista:7', 'casi', [5, 5, 5], null, { reglaLista: B.reglaDeVista(vista) })
    BD['buyhold|vista:0'] = { ...BD['buyhold|vista:0'], r: [9, 9, 9] }
    const c6 = await monta({ estrategias: [e1, e2, bh], estrategiaId: 'e2', onPaso3: (...x) => us.push(x) }); await espera(() => c6.conAtributo('data-lista-validar', 'vista:7').length); D.pulsa(c6.conAtributo('data-lista-validar', 'vista:7')[0]); await espera(() => /vista:7 ·/.test(c6.conAtributo('data-detalle-buscador')[0].textContent) && c6.conAtributo('data-usar-lista').length)
    ok(c6.conAtributo('data-conclusion')[0].getAttribute('data-conclusion') === 'mant', 'la conclusión: mejor mantén la lista'); D.pulsa(c6.conAtributo('data-usar-lista')[0]); ok(JSON.stringify(us) === '[["bh",{"nuevo":true,"lista":"vista:7"}]]', '«Mantener esta lista en un plan»: plan nuevo con «Buy&Hold» y esa vista') }
  // §472: «Usar en un plan» con la lista, las posiciones y el criterio de «Validar», y otro número de posiciones sin pisar las de siempre
  { const { mergeLista, validaLista } = require(R + '/lib/planes/lista.js'), { leerCombinaciones } = require(R + '/lib/combinaciones.js'), us = [], u = () => us[us.length - 1]
    const l5 = mergeLista(B.listaParaPlan({ universo: 'vista:7' }, 5)), r5 = B.reglasDeReparto(5), tuya = mergeLista(B.listaParaPlan({ universo: 'manual', simbolos: ['AAA', 'BBB'] }, 3)), entera = B.listaParaPlan({ universo: 'ndx_todo' })
    ok(l5.universo === 'vista:7' && l5.modo === 'concentrado' && Object.keys(r5).every(k => l5[k] === r5[k]) && l5.momentumN === 120 && l5.prioridad === 'momentum' && !validaLista(l5).length, 'la lista del plan lleva el MISMO reparto que «Validar» (concentrado, 5, momentum 120, desempate)')
    ok(tuya.simbolos.join() === 'AAA,BBB' && tuya.maxPosiciones === 3 && JSON.stringify(entera) === '{"universo":"ndx_todo","modo":"concentrado"}', 'una lista tuya va con sus valores; «Buy&Hold», con la lista entera y sin posiciones')
    ok(B.claveDe('e1', 'vista:7') === 'e1|vista:7' && B.claveDe('e1', 'vista:7', 5) === 'e1|vista:7|5' && !B.esVariante('e1|vista:7') && B.esVariante('e1|vista:7|5'), 'las claves de siempre no cambian; con otras posiciones, aparte')
    const c7 = await monta({ onPaso3: (...x) => us.push(x) }); await espera(() => c7.conAtributo('data-lista-validar').length === 2 && !c7.conAtributo('data-boton', 'usar-en-plan')[0].disabled)
    D.pulsa(c7.conAtributo('data-lista-validar', 'vista:7')[0]); await espera(() => c7.conAtributo('data-lista-validar', 'vista:7')[0].getAttribute('aria-selected') === 'true'); D.pulsa(c7.conAtributo('data-boton', 'usar-en-plan')[0]); await espera(() => us.length)
    ok(u()[0] === 'e1' && u()[1].nuevo === true && u()[1].lista.universo === 'vista:7' && u()[1].lista.maxPosiciones === 10 && /Vista «W» · 10 posiciones/.test(c7.conAtributo('data-boton', 'usar-en-plan')[0].getAttribute('title')), '«Usar en un plan» lleva la lista de la fila elegida y las 10 posiciones, y lo dice')
    const antes10 = JSON.stringify(BD['e1|ndx_todo']), nP7 = pedidas.length; D.escribe(c7.conAtributo('data-posiciones-validar')[0], '5'); await espera(() => c7.conAtributo('data-sin-calcular').length === 2)
    ok(!c7.conAtributo('data-lista-validar').length && !c7.conAtributo('data-antigua').length && pedidas.length === nP7 && c7.conAtributo('data-posiciones-hechas').map(x => x.textContent).join() === '10', 'con 5 posiciones: todo «Sin calcular», no se calcula solo y se puede volver a las 10')
    ok(/Vista «W» · 5 posiciones/.test(c7.conAtributo('data-boton', 'usar-en-plan')[0].getAttribute('title')), 'aunque con 5 no haya nada calculado, «Usar en un plan» sigue llevando la lista que estaba elegida')
    D.pulsa(c7.conAtributo('data-calcular-una', 'ndx_todo')[0]); await espera(() => BD['e1|ndx_todo|5'] && !c7.conAtributo('data-parar').length); const pe = pedidas[pedidas.length - 1][1]
    ok(pe.cfg.sizeRules.maxPosiciones === 5 && pe.buscador.semilla === 'e1|ndx_todo' && BD['e1|ndx_todo|5'].ajustes.posiciones === 5 && JSON.stringify(BD['e1|ndx_todo']) === antes10, 'calcula con 5, lo guarda aparte y las cifras de 10 siguen igual')
    ok(pedidas.length === nP7 + 1, 'mantener la lista no depende de las posiciones: no se repite')
    await espera(() => c7.conAtributo('data-lista-validar', 'ndx_todo').length); D.pulsa(c7.conAtributo('data-boton', 'usar-en-plan')[0]); await espera(() => us.length === 2)
    ok(u()[1].lista.universo === 'ndx_todo' && u()[1].lista.maxPosiciones === 5, 'y «Usar en un plan» lleva las 5')
    for (const mal of ['0', '21', '', '2.5']) { D.escribe(c7.conAtributo('data-posiciones-validar')[0], mal); await new Promise(r => setTimeout(r, 30)) }
    ok(c7.conAtributo('data-lista-validar').length === 1 && !c7.conAtributo('data-lista-validar', 'vista:7').length, 'un número que no vale (0, 21, vacío, 2,5) no cambia nada')
    D.pulsa(c7.conAtributo('data-posiciones-hechas', '10')[0]); await espera(() => c7.conAtributo('data-lista-validar').length === 2); ok(c7.conAtributo('data-lista-validar').length === 2 && c7.conAtributo('data-posiciones-hechas')[0].textContent === '5', 'se vuelve a las 10 de un clic')
    const cx = base(), solo = await leerCombinaciones(cx), todas = await leerCombinaciones(cx, { variantes: true })
    ok(!solo['e1|ndx_todo|5'] && !!todas['e1|ndx_todo|5'] && Object.keys(todas).length === Object.keys(solo).length + 1, 'las demás pantallas solo leen las de siempre')
    delete BD['e1|ndx_todo|5']
    const BPl = require(R + '/components/BuilderPlan.js').default, { renderToString } = require('react-dom/server')
    const pinta = (p) => renderToString(React.createElement(BPl, { estrategias: [e1], estrategiaId: 'e1', apiFetch: async () => ({ ok: false, json: async () => ({}) }), nuevaCon: true, inicial: { planes: [], simbolos: [] }, ...p }))
    const h = pinta({ listaInicial: B.listaParaPlan({ universo: 'ndx_todo' }, 5) }), h1 = pinta({ listaInicial: B.listaParaPlan({ universo: 'manual', simbolos: ['AAA'] }, 5) }), h0 = pinta({})
    ok(/en el Nasdaq-100 entero/.test(h) && /en AAA/.test(h1) && !/Nasdaq-100 entero/.test(h0), 'el plan nuevo se abre con esa lista; con un solo valor, con ese valor; sin lista, como siempre') }
  falla = true; const c3 = await monta(); await espera(() => c3.conAtributo('data-fallo').length)
  ok(/caída/.test(c3.conAtributo('data-fallo')[0].textContent), 'si la base falla, lo dice')
  console.log(fallos ? `validar: ${fallos} FALLOS` : 'validar: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })

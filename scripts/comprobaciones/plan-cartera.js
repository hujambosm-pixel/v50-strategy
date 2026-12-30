// scripts/comprobaciones/plan-cartera.js — EL PLAN CON UNA SOLA CARTERA (docs/builder.md §325; lib/planes/cartera.js). Las corre comunes.sh.
// Termina en 0 si todo da lo esperado. Solo formato y conversión (el motor no cambia):
// 1 · A MANO: una parte con estrategia al 60 % + una parte Buy&Hold al 40 % con SPY 80 % / TQQQ 20 % → cartera: estrategia 60 %,
//     SPY 0,4 × 0,8 = 32 %, TQQQ 0,4 × 0,2 = 8 % (suma 100 %); aportaciones «según los de partida»; el motor de hoy aún no la calcula.
//     Dos partes Buy&Hold 50 % (SPY 50 % / QQQ 50 %) y 50 % (SPY 100 %) → SPY 25 + 50 = 75 %, QQQ 25 %. Dos estrategias → aviso.
//     Una parte Buy&Hold con «volver a los pesos cada año» (lo de antes) → regla «cada año, reequilibrar».
// 2 · VALIDACIÓN: suma 90 %, símbolo repetido, cartera vacía, estrategia sin valor.
// 3 · IDA Y VUELTA con TUS PLANES GUARDADOS (base local, solo lectura): formato 1 → cartera → formato 1 da EXACTAMENTE el mismo plan
//     (JSON canónico; lo de antes, ya convertido a las reglas únicas como lo abre la pantalla). Así el motor calcula lo mismo.
// 4 · EL MOTOR CON UNA CARTERA (§326): validaPlan, ejecutaPlan y evaluaPlan aceptan la cartera. A mano: A 50 % y B 50 % con 10.000 €
//     (A a 10 y B a 20; el último día A a 12 y B a 18) → 500 × 12 + 250 × 18 = 10.500 €, lo mismo que la parte Buy&Hold. Una cartera
//     mixta (estrategia + activo) todavía no se calcula y lo dice. PRUEBA DE ORO con PRECIOS REALES (caché local, solo lectura, clave de
//     servicio local): cada plan guardado, como cartera, da EXACTAMENTE la misma evaluación (plan y referencias).
// 5 · ACTIVOS Y ESTRATEGIAS JUNTOS (§327), cada pieza con su dinero. A mano (la estrategia de planes-estrategia.js: compra el día 2 a 105 y
//     vende el 9 a 114; ocioso plano a 50; SPY plano a 100 y el último cierre a 110): 80 % SPY + 20 % estrategia con 10.000 € → 80 × 110 +
//     2.000 × 114 / 105 = 10.971,43 €. Aportación de 1.000 € el 1 de abril: «según lo que vale ahora» (SPY 8.000 €, estrategia 2.000 × 112 /
//     105) o «según los de partida» (800 / 200). PRUEBA DE ORO con precios reales: sin impuestos y con comisión de % sin mínimo, la cartera
//     = 0,8 × todo a SPY + 0,2 × todo a la estrategia (la de tu primer plan guardado con estrategia de un valor).
// 6 · LISTAS Y VARIAS ESTRATEGIAS (§328): 40 % SPY + 30 % lista [A] + 30 % lista [B, C], cada una con su dinero → 11.675 € (cuentas en el
//     apartado); cada estrategia con su regla del ocioso (estado por separado); con impuestos al final; y el de JULIO a prorrata de lo que
//     vale cada pieza, cada una con lo suyo (10.486 €).
// 7 · REGLAS SOBRE CUALQUIER PIEZA (§329; dentro del apartado 5): la estrategia es «@e» en los pesos y en las reglas. «Vender @e → SPY» no
//     toca su operación abierta y actúa al salir (11.188,57 €); «mover 10 % de SPY a @e» deja ese dinero en su OCI (10.870,10 €); el dinero
//     nuevo entra por la cartera («de partida» = lo mismo que sin reglas; «a la liquidez»); validación y «Sin sus reglas». Con precios
//     reales, la cartera por el camino de las reglas (una regla que nunca actúa) = lo mismo al céntimo.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Math.abs(a - b) < 1e-12
const cerca2 = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))

const fs = require('fs')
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
    { const m = K.planDesdeCartera(plan), ps = m && m.piezas; ok(!!m && m.reparto.cuenta === 'piezas' && m.reparto.aportacionesA === 'pesos' && ps.length === 2 && ps[0].tipo === 'pesos' && cerca(ps[0].peso, 0.4) && cerca(ps[0].pesos[0].peso, 0.8) && cerca(ps[0].pesos[1].peso, 0.2) && ps[1].id === 'e' && cerca(ps[1].peso, 0.6), 'mixta (§327): los activos en una parte Buy&Hold al 40 % (SPY 80 / TQQQ 20 dentro) y la estrategia al 60 %, cada una con su dinero') }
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
    const filas = (await res.json() || []).filter?.(x => Array.isArray(x?.plan?.piezas)) ?? []   // §340: los guardados ya como cartera (formato 2) no tienen piezas: los prueba plan-cartera-pantalla
    ok(Array.isArray(filas), `planes guardados leídos de la base (${Array.isArray(filas) ? filas.length : 'error'})`)
    for (const { id, plan } of Array.isArray(filas) ? filas : []) {
      const antes = { ...plan, piezas: plan.piezas.map(x => x.tipo === 'pesos' && x.normas === undefined ? N.piezaConNormas(x) : x) }
      const { plan: cart, avisos } = K.carteraDesdePlan(plan)
      const vuelta = cart && K.planDesdeCartera(cart)
      ok(!!vuelta && L.jsonCanonico(vuelta) === L.jsonCanonico(antes) && avisos.length === 0, `plan ${id}: ida y vuelta idéntica${cart ? ` (${K.piezasCartera(cart).map(p => `${K.claveDe(p)} ${Math.round(p.peso * 1000) / 10} %`).join(', ')})` : ''}`)
    }
  }

  // 4 · El motor con una cartera
  {

    const Pl = require(R + '/lib/planes/plan.js'), Ev = require(R + '/lib/planes/evalua.js'), Ds = require(R + '/lib/planes/datosServidor.js')
    const F = ['2020-01-02', '2020-01-03', '2020-01-06'], v = (px) => F.map((_, k) => ({ open: px[k], close: px[k] }))
    const vel = (cs) => cs.map((c, k) => ({ date: F[k], open: c, high: c, low: c, close: c }))
    const datos = { fechas: F, qqq: v([100, 100, 100]), etf: F.map(() => null), spy: v([100, 100, 100]), velas: { A: vel([10, 10, 12]), B: vel([20, 20, 18]) } }
    const c = { ...base, formato: 2, periodo: { desde: F[0], hasta: F[2] }, cartera: { piezas: [{ id: 'A', tipo: 'activo', simbolo: 'A', peso: 0.5 }, { id: 'B', tipo: 'activo', simbolo: 'B', peso: 0.5 }], aportaciones: 'ahora', normas: [] } }
    ok(Pl.validaPlan(c).length === 0, `cartera A 50 % / B 50 %: válida (${Pl.validaPlan(c).join(' ')})`)
    let r = null, e = null
    try { r = Pl.ejecutaPlan(c, datos) } catch (x) { e = x.message }
    ok(r && Math.abs(r.valorNeto - 10500) < 1e-6, `500 × 12 + 250 × 18 = 10.500 € (${r ? r.valorNeto : e})`)
    ok(r && JSON.stringify(r) === JSON.stringify(Pl.ejecutaPlan(K.planDesdeCartera(c), datos)), 'la misma ejecución que la parte Buy&Hold de siempre')
    const mixta = { ...c, cartera: { ...c.cartera, piezas: [est('e', 0.5), { id: 'A', tipo: 'activo', simbolo: 'A', peso: 0.5 }], normas: [{ arma: { calendario: 'anio', veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } }] } }
    ok(Pl.validaPlan(mixta).length === 0 && K.planDesdeCartera(mixta).reparto.cuenta === 'cartera', `cartera mixta CON REGLAS (§329): ya se calcula (${Pl.validaPlan(mixta).join(' ')})`)
    const con = (n) => ({ ...c, cartera: { ...c.cartera, piezas: Array.from({ length: n }, (_, k) => est(`e${k + 1}`, 1 / n)) } })   // §490: hasta 8
    ok(Pl.validaPlan(con(8)).length === 0, `con 8 estrategias, válida (${Pl.validaPlan(con(8)).join(' ')})`)
    ok(Pl.validaPlan(con(9)).join() === K.AVISO_CARTERA_TODAVIA, `con 9 no se calcula y lo dice (${Pl.validaPlan(con(9)).join(' ')})`)
    ok(Pl.validaPlan({ ...c, cartera: { ...c.cartera, piezas: [c.cartera.piezas[0]] } }).some(m => m.includes('suman 50 %')), 'cartera que suma 50 %: lo dice validaPlan')

    // Prueba de oro con precios reales
    const env = Object.fromEntries(fs.readFileSync(R + '/.env.local', 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()] }))
    const S = env.SUPABASE_SERVICE_ROLE_KEY, U = env.NEXT_PUBLIC_SUPABASE_URL
    ok(!!S && /^http:\/\/(127\.0\.0\.1|localhost)/.test(U || ''), 'base local con clave de servicio en .env.local')
    const res = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: 'SELECT id, plan FROM public.planes_inversion ORDER BY id' }) })
    const filas = (await res.json() || []).filter?.(x => Array.isArray(x?.plan?.piezas)) ?? []   // §340: los guardados ya como cartera (formato 2) no tienen piezas: los prueba plan-cartera-pantalla
    for (const { id, plan } of Array.isArray(filas) && S ? filas : []) {
      if (plan.piezas.some(x => x.donde === 'lista')) { console.log(`--   plan ${id}: con lista (necesita /api/multibacktest), no se mide aquí`); continue }
      const { plan: cart } = K.carteraDesdePlan(plan)
      const cd = await Ds.cargaDatosPlan(cart, { d0: plan.periodo.desde, d1: plan.periodo.hasta, supaUrl: U, headers: { apikey: S, Authorization: `Bearer ${S}` } })
      if (cd.error) { ok(false, `plan ${id}: ${cd.error}`); continue }
      // Lo de antes (volver / reglas / escalones), convertido a las reglas únicas como lo abre la pantalla (§318): lo que ves hoy.
      const hoy = { ...plan, piezas: plan.piezas.map(x => x.tipo === 'pesos' && x.normas === undefined ? N.piezaConNormas(x) : x) }
      const a = Ev.evaluaPlan(hoy, cd.datos, { detalle: false }), b = Ev.evaluaPlan(cart, cd.datos, { detalle: false })
      ok(JSON.stringify(a) === JSON.stringify(b), `plan ${id}: como cartera, la misma evaluación (${Math.round(a.plan.medidas.valorNeto * 100) / 100} €)`)
    }
  }

  // 5 · ACTIVOS Y ESTRATEGIAS EN LA MISMA CARTERA (§327), cada pieza con su dinero.
  {
    const Pl = require(R + '/lib/planes/plan.js'), Ev = require(R + '/lib/planes/evalua.js'), Ds = require(R + '/lib/planes/datosServidor.js')
    const dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
    // La estrategia de planes-estrategia.js: cruce del cierre sobre su EMA 2 (compra el día 2 a 105, vende el 9 a 114); ocioso OCI plano a 50.
    const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'Cruce EMA', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
      entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
      salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
      parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
    const PER = [[100, 100, 100, 100], [100, 105, 100, 104], [105, 108, 104, 107], [107, 111, 106, 110], [110, 113, 109, 112], [112, 116, 111, 115],
      [115, 119, 114, 118], [118, 121, 117, 120], [120, 120, 112, 113], [114, 115, 113, 114], [114, 115, 113, 114], [114, 115, 113, 114]]
    const datosMano = (fp) => {
      const cal = Array.from({ length: 300 }, (_, i) => dia('2019-01-01', i)), fechas = [...cal, ...fp], n = fechas.length
      const vela = (date, [o, h, l, c]) => ({ date, open: o, high: h, low: l, close: c, volume: 1000 })
      const spy = fechas.map((date, i) => ({ date, open: 100, close: i === n - 1 ? 110 : 100 }))   // SPY plano a 100; el último cierre, 110
      return { fechas, qqq: fechas.map(date => ({ date, open: 100, close: 100 })), spy, etf: fechas.map(() => null),
        velas: { TEST: fechas.map((f, i) => vela(f, i < 300 ? [100, 100, 100, 100] : PER[i - 300])), OCI: fechas.map(f => vela(f, [50, 50, 50, 50])) } }
    }
    const seguidas = Array.from({ length: 12 }, (_, i) => dia('2020-03-02', i))
    const conAbril = [...Array.from({ length: 5 }, (_, i) => dia('2020-03-02', i)), ...Array.from({ length: 7 }, (_, i) => dia('2020-04-01', i))]
    const pe = { id: 'e', tipo: 'estrategia', estrategia: { id: 'x', name: 'Cruce EMA', definition: EMA, params: { ema: 2 } }, activo: 'TEST', peso: 0.2, ocioso: 'OCI', aportacionDentro: 'espera', apalancamiento: 1 }
    const cart = (fp, aport = 'ahora', ap = { frecuencia: 'ninguna' }) => ({ ...base, formato: 2, dinero: { ...base.dinero, aportaciones: ap }, periodo: { desde: fp[0], hasta: fp[fp.length - 1] },
      cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.8 }, pe], aportaciones: aport, normas: [] } })
    {
      const c = cart(seguidas)
      ok(Pl.validaPlan(c).length === 0, `80 % SPY + 20 % estrategia: válida (${Pl.validaPlan(c).join(' ')})`)
      const r = Pl.ejecutaPlan(c, datosMano(seguidas)), esp = 8000 / 100 * 110 + 2000 * 114 / 105
      ok(cerca2(r.valorNeto, esp), `a mano: SPY 80 × 110 = 8.800 € + estrategia 2.000 × 114 / 105 = 2.171,43 € → ${esp.toFixed(6)} (obtenido ${r.valorNeto.toFixed(6)})`)
      ok(r.estrategias.e.operaciones.length === 1 && r.estrategias.e.dentro.join('') === '001111111000', 'la estrategia, con SU dinero: la misma operación y la misma franja que sola')
    }
    // Aportación de 1.000 € el 1 de abril (el día 5; la estrategia está dentro: abre a 112, vale 2.000 × 112 / 105).
    {
      const ap = { importe: 1000, frecuencia: 'mensual' }, dm = datosMano(conAbril)
      const vE = 2000 * 112 / 105, T0 = 8000 + vE, aS = 1000 * 8000 / T0, aE = 1000 * vE / T0
      const rA = Pl.ejecutaPlan(cart(conAbril, 'ahora', ap), dm), espA = (8000 + aS) / 100 * 110 + 2000 * 114 / 105 + aE
      ok(cerca2(rA.valorNeto, espA), `«según lo que vale ahora»: SPY recibe 1.000 × 8.000 / ${T0.toFixed(2)} = ${aS.toFixed(2)} €, la estrategia ${aE.toFixed(2)} € (espera en OCI) → ${espA.toFixed(6)} (obtenido ${rA.valorNeto.toFixed(6)})`)
      const rP = Pl.ejecutaPlan(cart(conAbril, 'partida', ap), dm), espP = 8800 / 100 * 110 + 2000 * 114 / 105 + 200
      ok(cerca2(rP.valorNeto, espP), `«según los de partida»: 800 € a SPY y 200 € a la estrategia → ${espP.toFixed(6)} (obtenido ${rP.valorNeto.toFixed(6)})`)
    }
    // 7 · REGLAS SOBRE CUALQUIER PIEZA (§329): la estrategia se nombra «@e» en los pesos y en las reglas.
    {
      const nunca = { arma: { peso: { simbolo: '@e', op: 'menos', pct: 1 }, veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } }
      const conReglas = (fp, normas, aport = 'ahora', ap) => { const c = cart(fp, aport, ap); return { ...c, cartera: { ...c.cartera, normas } } }
      const dm = datosMano(seguidas), vE = (px) => 2000 * px / 105
      // a) Una regla que quita dinero a la estrategia cuando pesa más del 21 % («vender @e → SPY», cualquier día que se cumpla): mientras
      //    está DENTRO (del día 2 al 9) no tiene nada esperando y no actúa (nunca se toca una operación abierta). Sale el día 9 a 114 → su
      //    dinero espera en OCI; al cierre pesa 2.171,43 / 10.171,43 = 21,35 % → el día 10 se vende su OCI y se compra SPY:
      //    (8.000 + 2.171,43) / 100 = 101,71 SPY × 110 = 11.188,57 €.
      const quita = { arma: { peso: { simbolo: '@e', op: 'mas', pct: 21 }, veces: 'cada', cuando: 'esta' }, espera: null, hace: { tipo: 'vender', de: '@e', a: 'SPY' }, acaba: { tipo: 'momento' } }
      const pa = conReglas(seguidas, [quita])
      ok(Pl.validaPlan(pa).length === 0 && K.planDesdeCartera(pa).reparto.cuenta === 'cartera', `§329 cartera con una regla sobre «@e»: válida (${Pl.validaPlan(pa).join(' ')})`)
      let ra = null, e = null; try { ra = Pl.ejecutaPlan(pa, dm, { libro: true }) } catch (x) { e = x.message }
      const espA = (8000 + vE(114)) / 100 * 110
      ok(ra && cerca2(ra.valorNeto, espA), `§329 a mano: con la estrategia DENTRO la regla no hace nada; al salir, su dinero pasa a SPY → ${espA.toFixed(6)} € (obtenido ${ra ? ra.valorNeto : e})`)
      const dias = ra ? ra.pesos.cartera.normas.historial.filter(h => h.que === 'vender').map(h => h.actua) : []
      ok(dias.join() === seguidas[10], `§329 actuó una sola vez, el día después de salir (${dias.join()})`)
      ok(ra && ra.estrategias.e.operaciones.length === 1 && ra.libro.movimientos.filter(x => x.simbolo === 'TEST' && x.tipo === 'venta').every(x => x.fecha === seguidas[9]), '§329 la operación abierta sigue entera: se vende solo cuando la estrategia vende')
      // b) «Mover el 10 % de la cartera de SPY a @e» (una vez) el día 5 (pesa > 21 % al cierre del día 4): a la apertura, cartera =
      //    8.000 + 2.000 × 112 / 105; se vende el 10 % de eso en SPY y el dinero se le da a la estrategia, que está dentro: espera en su OCI.
      const pon = { arma: { peso: { simbolo: '@e', op: 'mas', pct: 21 }, veces: 'una' }, espera: null, hace: { tipo: 'mover', de: 'SPY', a: '@e', pct: 10, sobre: 'parte' }, acaba: { tipo: 'momento' } }
      let rb = null; try { rb = Pl.ejecutaPlan(conReglas(seguidas, [pon]), dm, { libro: true }) } catch (x) { e = x.message }
      const X = 0.1 * (8000 + vE(112)), espB = (8000 - X) / 100 * 110 + vE(114) + X
      ok(rb && cerca2(rb.valorNeto, espB), `§329 a mano: mueve ${X.toFixed(2)} € de SPY a la estrategia (a su OCI, porque está dentro) → ${espB.toFixed(6)} € (obtenido ${rb ? rb.valorNeto : e})`)
      const oci = rb ? rb.libro.movimientos.filter(x => x.pieza === 'e' && x.simbolo === 'OCI' && x.tipo === 'compra' && x.fecha === seguidas[5]).reduce((t, x) => t + x.importe, 0) : NaN
      ok(cerca2(oci, X), `§329 ese dinero espera en el OCI de la estrategia (${oci.toFixed(2)} €)`)
      // c) Con reglas, el dinero nuevo entra por la cartera: «según los de partida» → 800 € a SPY y 200 € a la estrategia, lo mismo que
      //    sin reglas (§327); «a la liquidez» → los 1.000 € se quedan en liquidez.
      const ap = { importe: 1000, frecuencia: 'mensual' }, dA = datosMano(conAbril)
      const rP = Pl.ejecutaPlan(conReglas(conAbril, [nunca], 'partida', ap), dA), espP = 8800 / 100 * 110 + vE(114) + 200
      ok(cerca2(rP.valorNeto, espP) && cerca2(rP.valorNeto, Pl.ejecutaPlan(cart(conAbril, 'partida', ap), dA).valorNeto), `§329 aportación con reglas «según los de partida»: ${espP.toFixed(6)} €, lo mismo que sin reglas (obtenido ${rP.valorNeto.toFixed(6)})`)
      const pl = cart(conAbril, 'liquidez', ap)
      ok(Pl.validaPlan(pl).length === 0, `§329 «el dinero nuevo, a la liquidez» con estrategias: válido (${Pl.validaPlan(pl).join(' ')})`)
      const rL = Pl.ejecutaPlan(pl, dA), espL = 8800 + vE(114) + 1000
      ok(cerca2(rL.valorNeto, espL), `§329 a la liquidez: 8.800 + 2.171,43 + 1.000 = ${espL.toFixed(6)} € (obtenido ${rL.valorNeto.toFixed(6)})`)
      // d) Validación y referencia «Sin sus reglas».
      const mala = conReglas(seguidas, [{ ...quita, hace: { tipo: 'vender', de: '@x', a: 'SPY' } }])
      ok(Pl.validaPlan(mala).some(m => m.includes('«@x»')), `§329 una regla que nombra una estrategia que no está: lo dice (${Pl.validaPlan(mala).join(' ')})`)
      ok(Pl.validaPlan(conReglas(seguidas, [{ ...quita, arma: { caida: { quien: '@e', desde: 'maxHist', pct: 10 }, veces: 'cada' } }])).length > 0, '§329 la caída se mide en un símbolo, no en una estrategia')
      const refs = Ev.referenciasDe(pa)
      const sin = refs.find(x => x.id === 'SINREGLAS_cartera')
      ok(!!sin && cerca2(Pl.ejecutaPlan(sin.plan, dm).valorNeto, 8800 + vE(114)), `§329 referencia «Sin sus reglas»: la misma cartera sin tocarla = 8.800 + 2.171,43 € (${refs.map(x => x.id).join(', ')})`)
    }
    // PRUEBA DE ORO con precios reales: sin impuestos y con una comisión de % sin mínimo, las piezas no se tocan entre sí: la cartera
    // 80 % SPY + 20 % de la estrategia de un plan guardado = 0,8 × (todo a SPY) + 0,2 × (todo a la estrategia).
    const env = Object.fromEntries(fs.readFileSync(R + '/.env.local', 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()] }))
    const S = env.SUPABASE_SERVICE_ROLE_KEY, U = env.NEXT_PUBLIC_SUPABASE_URL
    const res = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: "SELECT id, plan FROM public.planes_inversion WHERE plan->'piezas'->0->>'tipo' = 'estrategia' AND coalesce(plan->'piezas'->0->>'donde', 'accion') <> 'lista' ORDER BY id LIMIT 1" }) })
    const [fila] = await res.json()
    if (!fila) console.log('--   no hay ningún plan guardado con una estrategia de un valor: la prueba de oro con precios reales no se hace')
    else {
      const x = fila.plan.piezas[0], comun = { ...base, formato: 2, periodo: fila.plan.periodo, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: { comisionPct: 0.1, comisionMinEur: 0, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } } }
      const mezcla = { ...comun, cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.8 }, { ...x, peso: 0.2 }], aportaciones: 'ahora', normas: [] } }
      const soloSpy = { ...comun, cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 1 }], aportaciones: 'ahora', normas: [] } }
      const soloEst = { ...comun, cartera: { piezas: [{ ...x, peso: 1 }], aportaciones: 'ahora', normas: [] } }
      const cd = await Ds.cargaDatosPlan(mezcla, { d0: comun.periodo.desde, d1: comun.periodo.hasta, supaUrl: U, headers: { apikey: S, Authorization: `Bearer ${S}` } })
      if (cd.error) ok(false, `plan ${fila.id}: ${cd.error}`)
      else {
        const v = (p) => Pl.ejecutaPlan(p, cd.datos, { detalle: false }).valorNeto
        const a = v(mezcla), b = 0.8 * v(soloSpy) + 0.2 * v(soloEst)
        ok(Math.abs(a - b) < 1e-6, `precios reales (estrategia del plan ${fila.id} en ${x.activo}): 80 % SPY + 20 % estrategia = 0,8 × solo SPY + 0,2 × solo la estrategia (${a.toFixed(4)} € y ${b.toFixed(4)} €)`)
        // §329: la misma cartera por el camino de las reglas (con una regla que nunca actúa): el mismo final al céntimo.
        const conR = { ...mezcla, cartera: { ...mezcla.cartera, normas: [{ arma: { peso: { simbolo: '@' + x.id, op: 'menos', pct: 1 }, veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } }] } }
        const c2 = v(conR)
        ok(K.planDesdeCartera(conR).reparto.cuenta === 'cartera' && Math.abs(c2 - a) < 1e-6, `§329 precios reales: con una regla que nunca actúa, la cartera manda y da lo mismo (${c2.toFixed(4)} €)`)
        ok(Ev.evaluaPlan(mezcla, cd.datos, { detalle: false }).referencias.length > 0, 'y se evalúa con sus referencias')
      }
    }
  }

  // 6 · LISTAS Y VARIAS ESTRATEGIAS (§328), cada una con su dinero.
  {
    const Pl = require(R + '/lib/planes/plan.js'), Li = require(R + '/lib/planes/lista.js'), Ev = require(R + '/lib/planes/evalua.js')
    const dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
    const F = Array.from({ length: 6 }, (_, k) => dia('2020-01-06', k))
    const activo = (symbol, precios, cands) => ({ symbol, fechas: F, abre: precios, cierra: precios, candidatos: cands.map(([e, pe, s, ps]) => ({ symbol, entryDate: F[e], entryPx: pe, exitDate: F[s], exitPx: ps })) })
    const lista = (n, max, activos) => ({ opciones: { modo: 'concentrado', n, maxPosiciones: max, prioridad: 'alfabetico' }, activos })
    const OCI = F.map(date => ({ date, open: 50, high: 50, low: 50, close: 50, volume: 1 }))
    const datos = { fechas: F, qqq: F.map(date => ({ date, open: 100, close: 100 })), spy: F.map((date, k) => ({ date, open: 100, close: k === 5 ? 110 : 100 })), etf: F.map(() => null), velas: { OCI },
      listas: { x: lista(1, 1, [activo('A', [10, 10, 10, 12, 12, 12], [[0, 10, 3, 12]])]),
        y: lista(2, 2, [activo('B', [20, 20, 21, 22, 23, 25], [[0, 20, 4, 25]]), activo('C', [5, 5, 5, 5, 5.5, 6], [[3, 5, 5, 6]])]) } }
    const regla = { filas: [{ quien: 'OCI', si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 3 } }, velas: 'diarias' }], siNo: 'LIQUIDEZ' }
    const ple = (id, peso, simbolos, max, extra = {}) => ({ id, tipo: 'estrategia', estrategia: foto, activo: simbolos[0], peso, ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1, velas: 'diarias',
      donde: 'lista', lista: Li.mergeLista({ simbolos, modo: 'concentrado', maxPosiciones: max }), ...extra })
    const c = (x = {}, y = {}) => ({ ...base, formato: 2, periodo: { desde: F[0], hasta: F[5] },
      cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.4 }, ple('x', 0.3, ['A'], 1, x), ple('y', 0.3, ['B', 'C'], 2, y)], aportaciones: 'partida', normas: [] } })
    const p = c()
    ok(Pl.validaPlan(p).length === 0, `40 % SPY + 30 % lista [A] + 30 % lista [B, C]: válida (${Pl.validaPlan(p).join(' ')})`)
    const m = K.planDesdeCartera(p)
    ok(m.reparto.cuenta === 'piezas' && m.piezas.map(x => x.id).join() === 'activos,x,y', 'tres piezas sueltas, cada una con su dinero')
    let r = null, e = null
    try { r = Pl.ejecutaPlan(p, datos, { libro: true }) } catch (x) { e = x.message }
    // X: 3.000 € → 300 A a 10, sale a 12 → 3.600. Y: 3.000 €, máx. 2 → 1.500 € de B a 20 (75); el día 3 C: su reparto (1.500 + 75 × 22) / 2 =
    // 1.575, pero solo tiene 1.500 libres → 300 C; B sale a 25 (1.875) y C a 6 (1.800) → 3.675. SPY 40 × 110 = 4.400. Total 11.675 €.
    ok(r && cerca2(r.valorNeto, 11675), `a mano: SPY 4.400 + lista A 3.600 + lista B/C 3.675 = 11.675 € (obtenido ${r ? r.valorNeto : e})`)
    const uds = (id, s) => r ? r.libro.movimientos.filter(x => x.pieza === id && x.simbolo === s && x.tipo === 'compra').reduce((t, x) => t + x.unidades, 0) : NaN
    ok(cerca2(uds('x', 'A'), 300) && cerca2(uds('y', 'B'), 75) && cerca2(uds('y', 'C'), 300), `cada lista con SU dinero: 300 A, 75 B y 300 C (${uds('x', 'A')}, ${uds('y', 'B')}, ${uds('y', 'C')})`)
    // Las dos con ocioso OCI y su regla (OCI sobre su SMA 3: plano, nunca se cumple → esperan en liquidez): lo mismo, y una franja por estrategia.
    const pr = c({ ocioso: 'OCI', ociosoRegla: regla }, { ocioso: 'OCI', ociosoRegla: regla })
    ok(Pl.validaPlan(pr).length === 0, `cada estrategia con su regla del dinero ocioso: válida (${Pl.validaPlan(pr).join(' ')})`)
    let rr = null; try { rr = Pl.ejecutaPlan(pr, datos) } catch (x) { e = x.message }
    ok(rr && cerca2(rr.valorNeto, 11675) && Object.keys(rr.ociosoReglas || {}).join() === 'x,y' && rr.ociosoReglas.y.estados.every(v => v === 0), `con su regla cada una: 11.675 € y el estado de cada regla por separado (${rr ? Object.keys(rr.ociosoReglas || {}) : e})`)
    // Impuestos de España: el de julio no llega (todo es de enero de 2020); al final, el 19 % de lo ganado: 1.675 × 0,19 = 318,25 €.
    const pi = { ...p, impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true } }
    let ri = null; try { ri = Pl.ejecutaPlan(pi, datos) } catch (x) { e = x.message }
    ok(ri && cerca2(ri.valorNeto, 11675 - 1675 * 0.19), `con impuestos: 11.675 − 19 % de 1.675 = ${(11675 - 1675 * 0.19).toFixed(2)} € (obtenido ${ri ? ri.valorNeto : e})`)
    // El impuesto de JULIO con piezas sueltas (§330, como en la realidad): primero la liquidez de la cuenta. SPY 40 % (40 a 100, plano), X 30 %
    // (300 A a 10, vende el 30/06/2020 a 12 → 3.600 en su liquidez), Y 30 % (150 B a 20, plano). 2020 ganó 600 → 114 € el 01/07/2021: salen
    // de la liquidez de X (3.600 €) y no se vende nada (antes, §328, cada pieza pagaba su parte y se vendían SPY y B). Final 10.600 − 114 = 10.486 €.
    {
      const G = ['2020-06-29', '2020-06-30', '2021-06-30', '2021-07-01', '2021-07-02']
      const act = (symbol, precios, cands) => ({ symbol, fechas: G, abre: precios, cierra: precios, candidatos: cands.map(([e0, pe, s, ps]) => ({ symbol, entryDate: G[e0], entryPx: pe, exitDate: G[s], exitPx: ps })) })
      const dj = { fechas: G, qqq: G.map(date => ({ date, open: 100, close: 100 })), spy: G.map(date => ({ date, open: 100, close: 100 })), etf: G.map(() => null), velas: {},
        listas: { x: lista(1, 1, [act('A', [10, 12, 12, 12, 12], [[0, 10, 1, 12]])]), y: lista(1, 1, [act('B', [20, 20, 20, 20, 20], [[0, 20, 4, 20]])]) } }
      const pj = { ...base, formato: 2, impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, periodo: { desde: G[0], hasta: G[4] },
        cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.4 }, ple('x', 0.3, ['A'], 1), ple('y', 0.3, ['B'], 1)], aportaciones: 'partida', normas: [] } }
      let rj = null; try { rj = Pl.ejecutaPlan(pj, dj, { libro: true }) } catch (x) { e = x.message }
      const vent = (s) => rj ? rj.libro.movimientos.filter(x => x.fecha === G[3] && x.tipo === 'venta' && x.simbolo === s).reduce((t, x) => t + x.unidades, 0) : NaN
      ok(rj && cerca2(rj.valorNeto, 10486), `julio con piezas sueltas: 10.600 − 114 = 10.486 € (obtenido ${rj ? rj.valorNeto : e})`)
      ok(vent('SPY') === 0 && vent('B') === 0, `§330 sale de la liquidez de la cuenta: no se vende nada (SPY ${vent('SPY').toFixed(4)}, B ${vent('B').toFixed(4)})`)
      ok(rj && rj.libro.movimientos.filter(x => x.tipo === 'impuesto').length === 1, 'en el libro, un solo apunte del impuesto de julio')
    }
    const refs = Ev.referenciasDe(p).map(x => x.id + (x.lista ? `(${x.lista})` : ''))
    ok(refs.includes('ACTIVO(x)'), `la referencia «la lista a partes iguales» mira los candidatos de su pieza (${refs.join(', ')})`)
  }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo bien.')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

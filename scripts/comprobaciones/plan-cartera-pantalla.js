// scripts/comprobaciones/plan-cartera-pantalla.js — la cartera única en los ajustes de la pantalla (lib/builder/carteraPantalla.js,
// docs/builder.md §331). 1) a mano: añadir, quitar, repartir el resto, claves de las reglas; 2) ida y vuelta: un plan guardado (formato 1)
// abierto en la pantalla y guardado otra vez da EXACTAMENTE la cartera de carteraDesdePlan; uno de formato 2, él mismo; con los planes
// guardados de verdad y con carteras inventadas (activos + estrategias, lista, regla del ocioso, reglas, comisión con mínimo).
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const canon = (x) => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const CP = require(R + '/lib/builder/carteraPantalla.js'), NP = require(R + '/lib/builder/normasPesos.js'), K = require(R + '/lib/planes/cartera.js'), Pl = require(R + '/lib/planes/plan.js')
  const f = require('./estrategias-congeladas.json').filas[0]
  const foto = require(R + '/lib/fotoEstrategia.js').fotoDe({ id: f.id, name: f.name, definition: f.definition, params: f.params || {} })

  // 1 · A mano
  {
    let c = CP.carteraVacia()
    c = CP.anadePieza(c, 'activo', { simbolo: 'SPY' })
    ok(c.piezas.length === 1 && c.piezas[0].id === 'a1' && c.piezas[0].peso === 100, 'cartera vacía + un activo: «a1» al 100 % (lo que falta para 100)')
    c = CP.anadePieza(c, 'estrategia', { estId: String(foto.id), foto, activo: 'AAPL' })
    ok(c.piezas.map(p => `${p.id}:${p.peso}`).join() === 'a1:50,e1:50', `ya suman 100 → la nueva coge la mitad de la más grande (${c.piezas.map(p => `${p.id}:${p.peso}`).join()})`)
    c = CP.anadePieza(c, 'activo', { simbolo: 'TQQQ' })
    ok(c.piezas.map(p => `${p.id}:${p.peso}`).join() === 'a1:25,e1:50,a2:25', `otra: la mitad de la más grande (la primera si empatan) (${c.piezas.map(p => `${p.id}:${p.peso}`).join()})`)
    ok(CP.sumaCartera(c) === 100, 'suman 100 %')
    const q = CP.quitaPieza(c, 'a2')
    ok(CP.sumaCartera(q) === 75 && CP.sumaCartera(CP.repartirRestoCartera(q)) === 100 && CP.repartirRestoCartera(q).piezas[1].peso === 75, '«Repartir el resto»: los 25 que faltan, a la última pieza (e1 → 75 %)')
    ok(CP.pesosParaReglas(c).pesos.map(x => `${x.simbolo}:${x.peso}`).join() === 'SPY:25,@e1:50,TQQQ:25', 'las reglas ven las piezas por su clave: SPY, @e1, TQQQ')
    let m = CP.carteraVacia(); for (let k = 0; k < 20; k++) m = CP.anadePieza(m, 'activo')
    ok(m.piezas.length === CP.MAX_PIEZAS_CARTERA, `como mucho ${CP.MAX_PIEZAS_CARTERA} piezas`)
    const a = { ...require(R + '/lib/builder/planPantalla.js').AJUSTES_PLAN, capital: 10000, aportacion: 300, cartera: c }
    const p2 = CP.planDeCartera(a, 'Prueba')
    ok(p2.formato === 2 && p2.cartera.piezas.map(p => `${p.tipo}:${p.peso}`).join() === 'activo:0.25,estrategia:0.5,activo:0.25' && p2.cartera.piezas[1].ocioso === 'LIQUIDEZ', 'el plan: formato 2, % en fracciones; la estrategia espera en liquidez por defecto')
    ok(Pl.validaPlan(p2).length === 0, `y es un plan válido para el motor (${Pl.validaPlan(p2).join(' ')})`)
  }

  // 2 · Ida y vuelta con carteras inventadas
  {
    const base = { tipo: 'plan', formato: 2, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { importe: 300, frecuencia: 'mensual', crecimientoAnual: 3 }, extraordinarias: [] },
      impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: { comisionPct: 0.1, comisionMinEur: 1, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, periodo: { desde: '2016-01-01', hasta: '2025-12-31' } }
    const est = (id, peso, extra = {}) => ({ id, tipo: 'estrategia', estrategia: foto, activo: 'AAPL', peso, ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1, velas: 'diarias', ...extra })
    const casos = {
      'activos y una estrategia': { ...base, cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.6 }, est('e1', 0.4)], aportaciones: 'partida', normas: [] } },
      'estrategia con ocioso GLD y su regla': { ...base, cartera: { piezas: [est('e1', 1, { ocioso: 'GLD', ociosoRegla: { filas: [{ quien: 'GLD', si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: 200 } } }], siNo: 'LIQUIDEZ' } })], aportaciones: 'ahora', normas: [] } },
      'con reglas sobre la estrategia': { ...base, costes: { comisionPct: 0, comisionMinEur: 0.185, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.8 }, est('e1', 0.2)], aportaciones: 'ahora',
        normas: [{ arma: { conds: [{ caida: { quien: 'SPY', desde: 'maxHist', pct: 20, modo: 'ha' } }], veces: 'cada' }, hace: { tipo: 'mover', de: 'SPY', a: '@e1', pct: 10, sobre: 'parte' }, acaba: { tipo: 'queda' } }] } },
    }
    for (const [k, p] of Object.entries(casos)) {
      ok(Pl.validaPlan(p).length === 0, `${k}: válido (${Pl.validaPlan(p).join(' ')})`)
      const { a } = CP.ajustesDeCartera(p), vuelta = CP.planDeCartera(a)
      ok(canon(vuelta) === canon(p), `${k}: abrir en la pantalla y guardar da el mismo plan`)
    }
  }

  // 3 · Los planes guardados de verdad (formato 1): abiertos y guardados = carteraDesdePlan, y el motor da lo mismo.
  {
    const res = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: 'SELECT id, plan FROM public.planes_inversion ORDER BY id' }) })
    const filas = await res.json()
    ok(Array.isArray(filas), `planes guardados leídos (${Array.isArray(filas) ? filas.length : JSON.stringify(filas).slice(0, 80)})`)
    for (const { id, plan } of Array.isArray(filas) ? filas : []) {
      const { plan: conv } = K.carteraDesdePlan(plan), { a } = CP.ajustesDeCartera(plan)
      if (!conv) { ok(a === null, `plan ${id}: no se puede convertir y la pantalla lo sabe`); continue }
      const vuelta = CP.planDeCartera(a)
      const sinNombre = ({ nombre: _n, descripcion: _d, ...r }) => ({ ...r, cartera: { ...r.cartera, normas: NP.normasDePieza({ normas: r.cartera.normas }) } })   // las reglas, en 3 piezas: como las abre la pantalla desde §321
      ok(canon(vuelta) === canon(sinNombre(conv)), `plan ${id}: abierto en la pantalla y guardado = su cartera convertida (${conv.cartera.piezas.map(K.claveDe).join(', ')})`)
      ok(canon(CP.planDeCartera(CP.ajustesDeCartera(vuelta).a)) === canon(vuelta), `plan ${id}: y otra vuelta, idéntico`)
    }
  }
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

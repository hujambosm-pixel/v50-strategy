// scripts/comprobaciones/plan-cartera-editor.js — EL EDITOR DE LA CARTERA (components/CarteraPlan.js, docs/builder.md §332). 1) lo puro
// (lib/builder/carteraPantalla.js: nombres de las piezas, «Así se lee», las claves «@e1» cambiadas por el nombre, los ejemplos convertidos
// en cartera y válidos); 2) el montaje con estado: cartera vacía, «＋ Añadir ▾» (activo, estrategia, liquidez), el % y «Repartir el resto»,
// 🗑, la estrategia plegada y abierta, «Sin señal, su dinero espera en…» con su regla, las aportaciones, las reglas con el nombre de la
// estrategia y «Cargar un ejemplo» con su pregunta. Lo corre comunes.sh. Termina en 0 si todo va bien.
//
// A MANO: cartera vacía + un activo = 100 %; + una estrategia: ya suman 100, coge la mitad de la más grande → 50 / 50; + liquidez: la mitad
// de la más grande (la primera si empatan) → 25 / 50 / 25. Con 10.000 €: 2.500 €, 5.000 €, 2.500 €.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
  salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
const FOTO = { id: 'x', name: 'Cruce de medias 50/200', definition: EMA, params: { ema: 2 } }
const NOMBRE = 'Cruce de medias 50/200 (en AAPL)'

;(async () => {
  D.pon()
  await C0.prepara(); C0.registra(R)
  const CP = require(R + '/lib/builder/carteraPantalla.js'), X = require(R + '/lib/builder/normasPesos.js'), Pa = require(R + '/lib/builder/planPantalla.js'), P = require(R + '/lib/planes/plan.js')
  const estD = (p) => ({ ...CP.piezaEstrategiaNueva('e1', p, 'x', 'AAPL') })
  const conE = { piezas: [CP.piezaActivoNueva('a1', 60, 'SPY'), estD(40)], aportaciones: 'ahora', normas: [] }
  const reglaE = { arma: { conds: [{ caida: { quien: 'SPY', desde: 'maxHist', pct: 20, modo: 'ha' } }], veces: 'cada' }, hace: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.4 }, { simbolo: '@e1', peso: 0.6 }] }, acaba: { tipo: 'queda' } }

  // ── 1 · Lo puro ──
  {
    ok(CP.nombrePieza(conE.piezas[0]) === 'SPY' && CP.nombrePieza(CP.piezaActivoNueva('a2', 10, 'LIQUIDEZ')) === 'Liquidez' && CP.nombrePieza(conE.piezas[1], [FOTO]) === NOMBRE
      && CP.nombrePieza(CP.piezaEstrategiaNueva('e2', 10), [FOTO]) === 'Estrategia sin elegir', 'nombres: «SPY», «Liquidez», «Cruce de medias 50/200 (en AAPL)», «Estrategia sin elegir»')
    const lista = { ...estD(40), donde: 'lista', lista: { ...Pa.AJUSTES_PLAN.lista, universo: 'manual', simbolos: ['AAPL', 'MSFT', 'NVDA'] } }
    ok(CP.dondePieza(lista) === '3 valores' && CP.dondePieza({ ...lista, lista: { universo: 'vista:7' } }, () => 'Rentabilidad') === 'la vista «Rentabilidad»' && CP.dondePieza({ ...lista, lista: { universo: 'ndx_vol_10' } }) === 'el Nasdaq-100',
      'dónde opera: «3 valores», «la vista «Rentabilidad»», «el Nasdaq-100»')
    const et = CP.etiquetasCartera(conE, [FOTO])
    ok(JSON.stringify(et) === JSON.stringify({ '@e1': NOMBRE }) && CP.conNombres('pasa a 40 % SPY + 60 % @e1', et) === `pasa a 40 % SPY + 60 % «${NOMBRE}»` && CP.muestraClave(et)('@e1') === `⚙ ${NOMBRE}` && CP.muestraClave(et)('SPY') === 'SPY',
      'las reglas ven «@e1» y se enseña «⚙ Cruce de medias 50/200 (en AAPL)»')
    const vs = CP.valoresReglasCartera(conE, [FOTO], [{ simbolo: 'SPY', nombre: 'SPDR' }, { simbolo: 'LIQUIDEZ', nombre: 'x' }])
    ok(vs.map(v => v.simbolo).join() === 'LIQUIDEZ,@e1,SPY', `buscadores de las reglas: liquidez, la estrategia y los valores (${vs.map(v => v.simbolo).join()})`)
    const L = CP.lineasCartera({ ...conE, normas: [reglaE] }, [FOTO], { conAportaciones: true })
    ok(L[0] === `La cartera empieza con 60 % SPY + 40 % con «${NOMBRE}» (sin señal, su dinero espera en liquidez).` && L[1] === 'Tus aportaciones van según los pesos de ese momento.'
      && /^Regla 1: Cuando SPY ha caído un 20 %.*pasa a 40 % SPY \+ 60 % «Cruce de medias 50\/200 \(en AAPL\)» y se queda así\.$/.test(L[2]) && /Todo se mira al cierre/.test(L[3]),
      `«Así se lee»: ${L.join(' | ')}`)
    const L2 = CP.lineasCartera({ ...conE, piezas: [conE.piezas[0], { ...estD(40), ocioso: 'GLD', ociosoRegla: { filas: [], siNo: 'LIQUIDEZ' } }] }, [FOTO])
    ok(L2.length === 2 && /espera en GLD cuando lo dice su regla/.test(L2[0]) && /^Sin reglas/.test(L2[1]), 'sin aportaciones no dice a dónde van; la espera en oro con su regla; «Sin reglas…»')
    ok(CP.lineasCartera(CP.carteraVacia())[0] === 'La cartera está vacía: añade un activo, una estrategia o la liquidez.', 'cartera vacía: lo dice')
    for (const e of X.EJEMPLOS_NORMAS) {
      const c = CP.carteraDeEjemplo(e, [FOTO]), plan = CP.planDeCartera({ ...Pa.AJUSTES_PLAN, capital: 10000, cartera: c })
      ok(CP.sumaCartera(c) === 100 && c.piezas.every(p => p.tipo === 'activo') && P.validaPlan(plan).length === 0, `ejemplo «${e.nombre}» como cartera: ${c.piezas.map(p => `${p.peso} % ${p.simbolo}`).join(' + ')}, ${c.normas.length} reglas; válido (${P.validaPlan(plan).join(' ')})`)
    }
  }

  // ── 2 · El montaje con estado ──
  {
    const path = require('path'), React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
    const CPlan = require(R + '/components/CarteraPlan.js').default
    const h = React.createElement
    // Las piezas de la pantalla del plan que el editor recibe (en BuilderPlan son internas): versiones sencillas.
    const Segmentos = ({ opciones, valor, onCambia, etiquetaGrupo }) => h('div', { role: 'group', 'aria-label': etiquetaGrupo }, opciones.map(([v, t]) => h('button', { key: String(v), type: 'button', 'aria-pressed': valor === v, onClick: () => onCambia(v) }, t)))
    const CampoNumero = ({ valor, onCambia, etiqueta }) => h('input', { 'aria-label': etiqueta, value: String(valor), onChange: e => { const n = Number(String(e.target.value).replace(',', '.')); if (Number.isFinite(n)) onCambia(n) } })
    const Etiqueta = ({ texto }) => h('div', null, texto)
    let ultima = null
    const Envoltorio = ({ inicial, ini = null, conAportaciones = false }) => {
      const [c, setC] = React.useState(inicial); ultima = c
      return h(CPlan, { c, onCambia: x => { ultima = x; setC(x) }, capital: 10000, conAportaciones, estrategias: [FOTO], estrategiaDe: id => String(id) === 'x' ? FOTO : null, valores: [{ simbolo: 'SPY', nombre: 'SPDR S&P 500' }, { simbolo: 'GLD', nombre: 'Oro' }, { simbolo: 'AAPL', nombre: 'Apple' }],
        datosLista: { watchlist: [], wlLists: [], rankingData: {} }, Segmentos, CampoNumero, Etiqueta, inicial: ini })
    }
    const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }
    const pesos = () => (ultima?.piezas || []).map(p => `${p.id}:${p.peso}`).join()
    const conTexto = (z, t) => z.todos(n => n.nodeName === 'BUTTON' && n.textContent === t)[0]

    // a) Vacía → ＋ Añadir: activo, estrategia, liquidez.
    let m = D.monta(h(Envoltorio, { inicial: CP.carteraVacia() }), RDC); await D.espera(40)
    const boton = (id) => m.raiz.conAtributo('data-boton', id)[0]
    ok(m.raiz.conAtributo('data-cartera-vacia').length === 1 && /La cartera está vacía/.test(m.raiz.conAtributo('data-asi-se-lee-cartera')[0]?.textContent || ''), 'vacía: lo dice arriba y en «Así se lee»')
    D.pulsa(boton('anadir-pieza')); await hasta(() => m.raiz.conAtributo('data-menu-anadir').length === 1)
    ok(m.raiz.conAtributo('data-anadir').length === 3, '«＋ Añadir ▾»: Un activo / Una estrategia / Liquidez')
    D.pulsa(m.raiz.conAtributo('data-anadir', 'activo')[0]); await hasta(() => pesos() === 'a1:100')
    ok(pesos() === 'a1:100' && !m.raiz.conAtributo('data-menu-anadir').length && /Suman 100 %/.test(m.raiz.conAtributo('data-suma-cartera')[0]?.textContent || ''), `un activo: 100 % y el menú se cierra (${pesos()})`)
    D.pulsa(boton('anadir-pieza')); await hasta(() => m.raiz.conAtributo('data-menu-anadir').length === 1)
    D.pulsa(m.raiz.conAtributo('data-anadir', 'estrategia')[0]); await hasta(() => pesos() === 'a1:50,e1:50')
    ok(pesos() === 'a1:50,e1:50' && m.raiz.conAtributo('data-cuerpo-pieza').length === 1 && /Elige la estrategia/.test(m.raiz.conAtributo('data-nombre-pieza')[0]?.textContent || ''), 'una estrategia: 50 / 50 y se abre para elegirla')
    D.pulsa(boton('anadir-pieza')); await hasta(() => m.raiz.conAtributo('data-menu-anadir').length === 1)
    D.pulsa(m.raiz.conAtributo('data-anadir', 'liquidez')[0]); await hasta(() => pesos() === 'a1:25,e1:50,a2:25')
    ok(ultima.piezas[2].simbolo === 'LIQUIDEZ' && m.raiz.conAtributo('data-tipo-pieza', 'liquidez').length === 1 && m.raiz.conAtributo('data-euros-pieza').map(z => z.textContent).join('|').replace(/\s/g, ' ') === '2.500 €|5.000 €|2.500 €',
      `liquidez: 25 / 50 / 25 y sus € (${m.raiz.conAtributo('data-euros-pieza').map(z => z.textContent).join(' | ')})`)
    D.pulsa(boton('anadir-pieza')); await hasta(() => m.raiz.conAtributo('data-menu-anadir').length === 1)
    ok((z => z.disabled === true || z.getAttribute('disabled') != null)(m.raiz.conAtributo('data-anadir', 'liquidez')[0]), 'la liquidez solo una vez: ya no se ofrece')
    D.pulsa(boton('anadir-pieza')); await hasta(() => !m.raiz.conAtributo('data-menu-anadir').length)
    m.quita(); await D.espera(5)

    // b) SPY 60 + la estrategia 40, abierta.
    m = D.monta(h(Envoltorio, { inicial: conE, ini: { abiertas: ['e1'] }, conAportaciones: true }), RDC); await D.espera(40)
    const pz = (id) => m.raiz.conAtributo('data-pieza', id)[0]
    ok(pz('e1').conAtributo('data-nombre-pieza')[0]?.textContent === 'Cruce de medias 50/200' && pz('e1').conAtributo('data-resumen-pieza')[0]?.textContent === 'en AAPL · velas diarias · sin señal, espera en liquidez',
      `la estrategia plegada a una línea: nombre y «${pz('e1').conAtributo('data-resumen-pieza')[0]?.textContent}»`)
    ok(pz('e1').conAtributo('data-velas-pieza', 'diarias').length === 1 && pz('e1').conAtributo('data-resumen-valores').length === 1 && pz('e1').conAtributo('data-espera-pieza', 'LIQUIDEZ').length === 1 && pz('e1').conAtributo('data-filtros-plan').length + 1 > 0,
      'abierta: velas, valores, «Sin señal, su dinero espera en»')
    D.pulsa(conTexto(pz('e1').conAtributo('data-espera-pieza')[0], 'Oro (GLD)')); await hasta(() => ultima.piezas[1].ocioso === 'GLD')
    ok(ultima.piezas[1].ocioso === 'GLD' && pz('e1').conAtributo('data-cuando-espera', 'siempre').length === 1, 'espera en oro: sale «Cuándo está dentro» (siempre)')
    D.pulsa(conTexto(pz('e1').conAtributo('data-cuando-espera')[0], 'Solo cuando lo diga una regla')); await hasta(() => !!ultima.piezas[1].ociosoRegla)
    ok(ultima.piezas[1].ociosoRegla?.filas?.length === 1 && /con su regla/.test(pz('e1').conAtributo('data-resumen-pieza')[0]?.textContent || ''), '«Solo cuando lo diga una regla»: una fila por defecto, y la línea de la pieza lo dice')
    D.pulsa(conTexto(pz('e1').conAtributo('data-espera-pieza')[0], 'Liquidez al 0 %')); await hasta(() => ultima.piezas[1].ocioso === 'LIQUIDEZ')
    ok(ultima.piezas[1].ociosoRegla === null && !pz('e1').conAtributo('data-cuando-espera').length, 'vuelta a liquidez: la regla se quita')
    D.pulsa(conTexto(pz('e1'), 'Compra más acción')); await hasta(() => ultima.piezas[1].aportacionDentro === 'compra')
    ok(ultima.piezas[1].aportacionDentro === 'compra', 'con aportaciones: «Si llega una aportación con la operación abierta» → «Compra más acción»')
    D.pulsa(conTexto(m.raiz.conAtributo('data-aportaciones-cartera')[0], 'Según los de partida')); await hasta(() => ultima.aportaciones === 'partida')
    ok(ultima.aportaciones === 'partida' && /Tus aportaciones van según los pesos de partida/.test(m.raiz.conAtributo('data-asi-se-lee-cartera')[0].textContent), 'a dónde van las aportaciones, y «Así se lee» lo dice')
    D.escribe(m.raiz.todos(n => n.getAttribute('aria-label') === '% de la pieza 1')[0], '50'); await hasta(() => pesos() === 'a1:50,e1:40')
    ok(/Suman 90 %/.test(m.raiz.conAtributo('data-suma-cartera')[0]?.textContent || ''), 'SPY a 50 %: «✕ Suman 90 %…»')
    D.pulsa(m.raiz.conAtributo('data-boton', 'repartir-resto')[0]); await hasta(() => pesos() === 'a1:50,e1:50')
    ok(pesos() === 'a1:50,e1:50', '«Repartir el resto»: los 10 que faltan, a la última pieza (50 / 50)')
    D.pulsa(m.raiz.conAtributo('data-fila-pieza')[0]); await hasta(() => !m.raiz.conAtributo('data-cuerpo-pieza').length)
    ok(!m.raiz.conAtributo('data-cuerpo-pieza').length, 'pulsar la fila la pliega')
    D.pulsa(pz('a1').conAtributo('data-boton', 'quitar-pieza')[0]); await hasta(() => pesos() === 'e1:50')
    ok(pesos() === 'e1:50', '🗑 quita la pieza')
    m.quita(); await D.espera(5)

    // c) Las reglas nombran la estrategia por su nombre; «Cargar un ejemplo» pregunta.
    m = D.monta(h(Envoltorio, { inicial: { ...conE, normas: [reglaE] } }), RDC); await D.espera(40)
    const frase = m.raiz.conAtributo('data-frase-norma')[0]?.textContent || ''
    ok(frase.includes(`«${NOMBRE}»`) && !frase.includes('@e1') && m.raiz.conAtributo('data-asi-se-lee-cartera')[0].textContent.includes(`60 % «${NOMBRE}»`), `la regla y «Así se lee» dicen el nombre, no «@e1» («${frase}»)`)
    D.pulsa(m.raiz.conAtributo('data-boton', 'anadir-norma')[0]); await hasta(() => m.raiz.conAtributo('data-menu-regla').length === 1); D.pulsa(m.raiz.conAtributo('data-clase-regla', 'caida')[0]); await hasta(() => ultima.normas.length === 2)
    ok(ultima.normas.length === 2, '«+ Añadir regla» en la cartera')
    D.escribe(m.raiz.conAtributo('data-ejemplo-normas')[0], 'todo'); await hasta(() => m.raiz.conAtributo('data-pregunta-ejemplo').length === 1)
    ok(m.raiz.conAtributo('data-pregunta-ejemplo').length === 1 && ultima.normas.length === 2, 'con piezas y reglas, «Cargar un ejemplo» pregunta antes')
    D.pulsa(m.raiz.conAtributo('data-boton', 'no-ejemplo')[0]); await hasta(() => !m.raiz.conAtributo('data-pregunta-ejemplo').length)
    D.escribe(m.raiz.conAtributo('data-ejemplo-normas')[0], 'todo'); await hasta(() => m.raiz.conAtributo('data-pregunta-ejemplo').length === 1)
    D.pulsa(m.raiz.conAtributo('data-boton', 'si-ejemplo')[0]); await hasta(() => ultima.piezas.length === 3 && ultima.piezas.every(p => p.tipo === 'activo'))
    ok(ultima.piezas.map(p => `${p.simbolo}:${p.peso}`).join() === 'SPY:60,QQQ:30,GLD:10' && ultima.normas.length > 2, `«Sí, cargarlo»: ${ultima.piezas.map(p => `${p.peso} % ${p.simbolo}`).join(' + ')} y sus reglas`)
    m.quita(); await D.espera(5)

    // d) Vacía: «Cargar un ejemplo» carga sin preguntar.
    m = D.monta(h(Envoltorio, { inicial: CP.carteraVacia() }), RDC); await D.espera(40)
    D.escribe(m.raiz.conAtributo('data-ejemplo-normas')[0], 'todo'); await hasta(() => ultima.piezas.length === 3)
    ok(ultima.piezas.length === 3 && !m.raiz.conAtributo('data-pregunta-ejemplo').length, 'vacía: el ejemplo se carga sin preguntar')
    m.quita(); await D.espera(5)
  }

  console.log(fallos ? `plan-cartera-editor: ${fallos} fallo(s)` : 'plan-cartera-editor: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

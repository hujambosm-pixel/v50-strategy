// scripts/comprobaciones/velas-seguidas.js — §373: «durante N velas seguidas» en las filas de las estrategias de tarjetas.
// Casos calculados a mano con velas inventadas. Uso: node scripts/comprobaciones/velas-seguidas.js   (termina en 0 si todo bien)
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'MAL '} ${m}`); if (!c) fallos++ }
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const N = require(R + '/lib/condiciones/nucleo.js'), I = require(R + '/lib/editor/interprete.js'), Df = require(R + '/lib/editor/definicion.js')
  const T = require(R + '/lib/builder/tarjetas.js'), H = require(R + '/lib/editor/historia.js')

  // 1) El núcleo
  ok(igual(N.seguidas([true, true, false, true, true, true], 2), [null, true, false, false, true, true]), 'seguidas(·, 2): T T F T T T → – T F F T T')
  ok(igual(N.seguidas([true, null, true, true], 2), [null, null, null, true]), 'un «sin dato» dentro de la ventana da «sin dato»')
  ok(igual(N.seguidas([false, true, true, true], 3), [null, null, false, true]), 'con 3: solo la 4.ª vela lleva 3 seguidas')
  ok(igual(N.seguidas([true, false], 1), [true, false]), 'con 1, la serie tal cual')

  // 2) Una estrategia inventada: compra a la apertura siguiente cuando el cierre está sobre su SMA de 3; vende cuando cae bajo ella.
  // Cierres: 10 10 10 | 11 12 13 | 9 9 | 12 13 14 15 | 8. SMA 3 (desde la 3.ª): 10, 10,33, 11, 12, 11,33, 10,33, 10, 11,33, 13, 14, 12,33.
  // Sobre la media: velas 3, 4, 5 (11>10, 12>10,33, 13>11), no 6 y 7 (9<12, 9<11,33), sí 8, 9, 10, 11 (12>10,33 …), no 12 (8<12,33).
  const cierres = [10, 10, 10, 11, 12, 13, 9, 9, 12, 13, 14, 15, 8]
  const velas = cierres.map((c, k) => ({ date: `2026-01-${String(k + 1).padStart(2, '0')}`, open: c, high: c, low: c, close: c, volume: 1000 }))
  const fila = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }
  const def = (senal) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'Prueba', entrada: { senal, orden: { tipo: 'apertura' } }, stops: [],
    salidas: [{ tipo: 'condicion', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'debajo' } }, precio: 'apertura', motivo: 'salida' }], parametros: { lista: [], version: 1, restricciones: [] } })
  const entradas = (d) => { const r = I.interpreta(d, velas); return [...(r.trades || []), ...(r.openPosition ? [r.openPosition] : [])].map(t => t.entryDate.slice(8)) }   // la abierta al final, también
  ok(igual(entradas(def(fila)), ['05', '10']), 'sin «velas seguidas»: compra el 05 (señal el 04) y el 10 (señal el 09)')
  ok(igual(entradas(def({ c: 'seguidas', n: 2, de: fila })), ['06', '11']), 'con 2 velas seguidas: una vela más tarde, el 06 y el 11')
  ok(igual(entradas(def({ c: 'seguidas', n: 4, de: fila })), ['13']), 'con 4: el primer tramo (3 velas) no llega; el segundo (09–12) se cumple el 12 → compra el 13')

  // 3) Validación y frase
  ok(!Df.validaCond({ c: 'seguidas', n: 2, de: fila }, {}).length, 'una fila con 2 velas seguidas es válida')
  ok(Df.validaCond({ c: 'seguidas', n: 1, de: fila }, {}).join(' ').includes('entre 1 y 99'), 'un retraso de 0 (n = 1) no vale: lo dice')
  ok(/1 vela más: señal retrasada/.test(Df.fraseCond({ c: 'seguidas', n: 2, de: fila }, {})), 'la frase dice «… 1 vela más: señal retrasada»')

  // 4) La fila del creador: ida y vuelta, sin «seguidas» todo igual (byte a byte)
  ok(igual(T.envuelve(T.filaDe(fila)), fila) && igual(T.envuelve(T.filaDe({ c: 'cruza', de: fila })), { c: 'cruza', de: fila }), 'sin «velas seguidas», la fila se guarda exactamente igual que antes')
  const f2 = T.conSeguidas(T.filaDe(fila), 2)
  ok(igual(T.envuelve(f2), { c: 'seguidas', n: 2, de: fila }) && igual(T.filaDe(T.envuelve(f2)), f2), 'con 2: se guarda { c: seguidas, n: 2 } y se vuelve a leer igual')
  const fNo = T.conSeguidas(T.conVuelta(T.filaDe(fila)), 3)
  ok(igual(T.envuelve(fNo), { c: 'seguidas', n: 3, de: { c: 'NO', de: fila } }) && igual(T.filaDe(T.envuelve(fNo)), fNo), 'también con «NO»')
  // §436: con «cruza», una vela después del cruce si sigue cumpliéndose (y solo una vez por cruce)
  const cr = T.conSeguidas(T.filaDe({ c: 'cruza', de: fila }), 2), nodo = { c: 'cruza', de: { c: 'seguidas', n: 2, de: fila } }
  ok(igual(T.envuelve(cr), nodo) && igual(T.envuelve(T.filaDe(nodo)), nodo) && !Df.validaCond(nodo, {}).length, 'con «cruza» y un retraso: se guarda y se vuelve a leer igual')
  ok(igual(I.serieCond(nodo, velas, {}).map((v, k) => v === true ? k : null).filter(k => k != null), [4, 9]), 'cruza en las velas 3 y 8 → con retraso 1, solo la 4 y la 9')
  ok(/^pasa a cumplirse que .*1 vela más: señal retrasada/.test(T.fraseFila(cr, {})) && T.fraseFila(T.filaDe({ c: 'cruza', de: fila }), {}).startsWith('pasa a cumplirse que ') && /justo la vela en que pasa.*retrasada 1 vela/.test(T.notaFila(cr, {})), 'la frase y la nota dicen las dos cosas')
  ok(!('seguidas' in T.conSeguidas(f2, null)), 'quitarlo deja la fila como era')
  ok(/1 vela más: señal retrasada/.test(T.fraseFila(f2, {})) && /señal retrasada 1 vela/.test(T.notaFila(f2, {})) && /Retrasar la señal/.test(T.ayudaFila(f2)), 'frase, nota y «?» lo dicen («señal retrasada 1 vela»)')
  // §374: en pantalla se escribe el RETRASO (n − 1); borrar el número para escribir otro no quita la opción
  ok(T.retrasoDe(2) === 1 && T.seguidasDeRetraso(3) === 4 && T.seguidasDeRetraso('') === '', 'retraso 1 = 2 velas seguidas; retraso 3 = 4')
  const fVacia = T.conSeguidas(f2, T.seguidasDeRetraso(''))
  ok(fVacia.seguidas === '' && T.erroresFila(fVacia, {}).seguidas, 'con la casilla vacía mientras se escribe, la opción sigue (con su error), no desaparece')
  const Fi = require(R + '/components/BuilderFila.js'), React = require(R + '/node_modules/react'), RDS = require(R + '/node_modules/react-dom/server')
  const html = RDS.renderToStaticMarkup(React.createElement(Fi.Fila, { f: f2, errores: {}, valores: {}, tarjeta: 'compra', color: '#fff', onCambia: () => {}, onQuita: () => {} }))
  ok(/Retrasar la señal/.test(html) && /value="1"/.test(html) && /vela</.test(html), 'la fila enseña «Retrasar la señal [1] vela ✕»')
  ok(T.erroresFila(T.conSeguidas(T.filaDe(fila), 0), {}).seguidas && !T.erroresFila(f2, {}).seguidas, 'un 0 en «velas seguidas» da error; un 2, no')

  // 5) Calentamiento: sin «seguidas», igual; con 10, nueve velas más.
  const sin = H.velasNecesarias(def(fila)), con = H.velasNecesarias(def({ c: 'seguidas', n: 10, de: fila }))
  ok(con === sin + 9, `calentamiento: ${sin} sin «seguidas» y ${con} con 10 (9 más)`)

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

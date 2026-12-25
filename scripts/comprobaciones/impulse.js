// scripts/comprobaciones/impulse.js — el Impulse MACD (docs/builder.md §443): cuentas a mano, el catálogo, la frase y el dibujo.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), Df = require(R + '/lib/editor/definicion.js'), In = require(R + '/lib/condiciones/indicadores.js'), F = require(R + '/lib/builder/fichas.js'), S = require(R + '/lib/builder/senales.js'), G = require(R + '/lib/indicadoresGrafico.js')
  // A mano, con 2 velas y señal de 2; máximo = cierre + 0,5 y mínimo = cierre − 0,5 (el precio medio es el cierre). Cierres 10, 11, 12, 13, 12, 9, 9.
  //   Banda alta (SMMA 2 del máximo): 11 · 11,75 · 12,625 · 12,5625 · 11,03125 · 10,265625; la baja, 1 menos.
  //   EMA 2: 10,5 · 11,5 · 12,5 · 12,1667 · 10,0556 · 9,3519; su EMA 2: 11 · 12 · 12,1111 · 10,7407 · 9,8148; m = 2 × EMA − la otra: 12 · 13 · 12,2222 · 9,3704 · 8,8889.
  //   Línea: 12 − 11,75 = 0,25 · 13 − 12,625 = 0,375 · dentro de la banda, 0 · 9,3704 − 10,03125 = −0,6609 · 8,8889 − 9,265625 = −0,3767.
  const cs = [10, 11, 12, 13, 12, 9, 9], velas = cs.map((c, i) => ({ date: `2024-01-0${i + 1}`, open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 1 }))
  const m = In.impulseMacd(velas, 2, 2), igual = (a, b) => a.length === b.length && a.every((x, i) => b[i] == null ? x == null : Math.abs(x - b[i]) < 5e-5)
  ok(igual(m.linea, [null, null, 0.25, 0.375, 0, -0.66088, -0.37674]), `la línea: ${m.linea.map(x => x == null ? '·' : x.toFixed(4)).join(' ')}`)
  ok(igual(m.senal, [null, null, null, 0.3125, 0.1875, -0.33044, -0.51881]), 'la señal: la media de las dos últimas')
  const fila = (e, v = velas) => K.impulse.serie(v, { n: 2, senal: 2, estado: e }).map(x => x == null ? '·' : x ? 'S' : 'n').join('')
  ok(fila('sube') === '···SnnS' && fila('baja') === '···nSSn', `sube, baja, baja, sube (${fila('sube')})`)
  ok(fila('positivo') === '··SSnnn' && fila('plano') === '··nnSnn' && fila('negativo') === '··nnnSS', 'positivo, en 0 y negativo')
  ok(fila('sobreSenal') === '···SnnS' && fila('bajoSenal') === '···nSSn', 'por encima y por debajo de su señal')
  // Con el precio quieto, la línea acaba en 0 y no se mueve: «sube» o «baja» sigue como la última vez que cambió.
  const largas = [...cs, ...Array(12).fill(9)].map((c, i) => ({ date: String(i), open: c, high: c + 0.5, low: c - 0.5, close: c })), q = In.impulseMacd(largas, 2, 2).linea
  ok(q.slice(-4).every(x => x === 0) && fila('sube', largas).slice(-4) === 'SSSS', 'si se queda en 0, conserva su última dirección')
  ok(!!Df.CONDICIONES_EDITOR.impulse && ['impulse', 'impulseGira'].every(k => F.CATALOGO.some(x => x.clave === k)), 'en el catálogo: cómo está y cuándo gira')
  const gira = { c: 'cruza', de: { c: 'impulse', p: { n: 34, senal: 9, estado: 'baja' } } }, def = { entrada: { senal: gira }, stops: [], salidas: [] }
  ok(/Impulse MACD \(34, 9\)/.test(Df.fraseCond(gira, {})), Df.fraseCond(gira, {}))
  const osc = S.indicadoresDe(def, {}).osciladores, g = G.seriesOsciladores(osc, velas)
  ok(osc.length === 1 && osc[0].tipo === 'impulse' && g.length === 2 && g[0].tipo === 'histograma' && g[1].panel === g[0].panel, 'se dibuja en su propio panel: barras y señal')
  // La casilla de prueba de un stop que sube con otra condición: solo sus velas, sin «su media» vacía.
  const cas = (si) => require(R + '/lib/builder/ensayo.js').camposDePrueba({ entrada: { orden: { tipo: 'apertura' }, senal: { c: 'impulse', p: { n: 34, senal: 9, estado: 'sube' } } }, stops: [{ id: 's', tipo: 'trailing', si, nivel: { campo: 'low', velas: 2 }, motivo: 'stop' }], salidas: [] }).find(x => x.bloque === 'Stop').partes.map(p => typeof p === 'object' ? '▯' : p).join(' ')
  ok(cas(gira) === 'al cumplirse su condición, sube al mínimo de ▯ velas' && cas({ c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: 10 } }) === 'bajo su media ( ▯ ), sube al mínimo de ▯ velas', `la casilla del stop: «${cas(gira)}»`)
  console.log(fallos ? `impulse: ${fallos} FALLOS` : 'impulse: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

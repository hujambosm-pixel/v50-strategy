// scripts/comprobaciones/universo-backtesting.js — los universos «de cada momento» del Backtesting (docs/builder.md §423).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// A mano, el Nasdaq-100 entero de 2019 a 2021:
//   A miembro siempre · B del 01/06/2019 al 01/03/2020 y otra vez desde el 01/01/2021 · C (sin precios) hasta 2020 · X e Y, dos clases de la misma
//   empresa a la vez (X entró antes: queda X) · V cambió de símbolo a W el 01/07/2020 (misma empresa, sin coincidir: valen los dos) ·
//   Z salió en 2018 (no cuenta) · E excluido (no cuenta).
//   Elegidos del 1 de enero: 2019 A, V, X · 2020 A, B, V, X · 2021 A, B, W, X.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
const E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = JSON.stringify
;(async () => {
  await C0.prepara(); C0.registra(R)
  const B = require(R + '/lib/universoBacktesting.js'), U = require(R + '/lib/universoDinamico.js')
  const t = (s, nombre, desde, hasta = null, mas = {}) => ({ simbolo: s, simbolo_yahoo: s, nombre, desde, hasta, excluido_motivo: null, ...mas })
  const M = [t('A', 'Alfa', '2008-01-01'), t('B', 'Beta', '2019-06-01', '2020-03-01'), t('B', 'Beta', '2021-01-01'), t('C', 'Ce', '2010-01-01', '2020-01-01'),
    t('Y', 'Equis (Class B)', '2015-01-01'), t('X', 'Equis (Class A)', '2012-01-01'), t('V', 'Uve', '2010-01-01', '2020-07-01'), t('W', 'Uve', '2020-07-01'),
    t('Z', 'Zeta', '2008-01-01', '2018-01-01'), t('E', 'E', '2008-01-01', null, { excluido_motivo: 'x' })]
  const u = B.universoNdx(M, new Set(['A', 'B', 'X', 'Y', 'V', 'W', 'Z', 'E']), '2019-01-01', '2021-12-31')
  ok(txt(u.simbolos) === '["A","B","V","W","X"]' && txt(u.sinPrecios) === '["C"]' && u.total === 6, `los valores del periodo: ${u.simbolos} · sin precios: ${u.sinPrecios}`)
  ok(txt(u.mascara.B) === '[["2019-06-01","2020-03-01"],["2021-01-01","9999-12-31"]]', `B entra, sale y vuelve: ${txt(u.mascara.B)}`)
  ok(txt(u.elegidos) === '{"2019":["A","V","X"],"2020":["A","B","V","X"],"2021":["A","B","W","X"]}', `los del 1 de enero: ${txt(u.elegidos)}`)
  ok(!U.admiteEntrada(u.mascara, 'B', '2020-03-01') && U.admiteEntrada(u.mascara, 'B', '2020-02-28') && U.admiteEntrada(u.mascara, 'V', '2020-06-30') && !U.admiteEntrada(u.mascara, 'V', '2020-07-01') && U.admiteEntrada(u.mascara, 'W', '2020-07-01'), 'el día de salida ya no se compra; con el cambio de símbolo, uno releva al otro')

  // El botón
  const datos = { miembros: M, conPrecios: ['A', 'B', 'X', 'V', 'W'] }, per = { fromDate: '2019-01-01', toDate: '2021-12-31' }
  const e1 = B.estadoUniversoBt({ universo: 'ndx_todo', datos, ...per, estrategias: ['1'] }), e2 = B.estadoUniversoBt({ universo: 'ndx_todo', datos, ...per, estrategias: ['1', '2'] })
  ok(e1.activo && e1.peticion.regla === 'indice' && e1.peticion.conReferencias && e2.activo && / · 2 ESTRATEGIAS$/.test(e2.texto), `se ejecuta con una y con varias estrategias: ${e2.texto}`)
  ok(B.estadoUniversoBt({ universo: 'manual', ...per, estrategias: ['1'] }) === null && !B.estadoUniversoBt({ universo: 'ndx_todo', datos, ...per }).activo && /01\/01\/2016/.test(B.estadoUniversoBt({ universo: 'ndx_todo', datos, fromDate: '2012-01-01', toDate: '2020-01-01', estrategias: ['1'] }).motivo) && !B.estadoUniversoBt({ universo: 'ndx_todo', datos, ...per, estrategias: ['1', '__portfolio__'] }).activo, 'no con «Lista manual», sin estrategia, antes de 2016 ni con ◈ Multicartera')
  const dv = { nombre: 'Buenas', primera: '2011-01-03', semanas: [['2019-01-07', ['A']], ['2019-01-14', ['A', 'B']]] }
  const v = B.estadoUniversoBt({ universo: 'vista:7', datos: dv, fromDate: '2019-01-01', toDate: '2019-01-31', estrategias: ['1'] })
  ok(v.activo && txt(v.peticion.mascara) === '{"A":[["2019-01-07","2019-01-21"]],"B":[["2019-01-14","2019-01-21"]]}' && v.peticion.n === 7 && v.peticion.nombre === 'Vista «Buenas»' && txt(v.peticion.elegidos) === '{}', `una vista: ${txt(v.peticion.mascara)}`)

  // Lo que se lee: la vista guardada, con la sesión; si ya no existe, lo dice.
  const pedidas = []
  const d = await B.cargaUniversoBt('vista:7', { url: 'u', headers: {}, vistas: [{ id: 7, nombre: 'Buenas', vista: { filtros: {} } }], pideApi: async (r, o) => { pedidas.push([r, JSON.parse(o.body).desde]); return { json: async () => ({ semanas: dv.semanas, primera: '2011-01-03' }) } } })
  const e = await B.cargaUniversoBt('vista:8', { url: 'u', headers: {}, vistas: [], pideApi: null }).catch(x => x.message)
  ok(d.nombre === 'Buenas' && txt(pedidas) === '[["/api/replay-vista","2011-01-03"]]' && /ya no existe/.test(e), `lee la vista de cada lunes; si se borró: «${e}»`)

  // §463: el S&P 500 entero, igual que el Nasdaq-100 y desde 2010. Más de 1.000 filas: se leen todas, por páginas.
  const s1 = B.estadoUniversoBt({ universo: 'sp500_todo', datos, fromDate: '2012-01-01', toDate: '2021-12-31', estrategias: ['1'] }), pag = []
  ok(s1.activo && s1.peticion.regla === 'indice' && s1.peticion.n === null && /S&P 500 entero/.test(s1.peticion.nombre) && /01\/01\/2010/.test(B.estadoUniversoBt({ universo: 'sp500_todo', datos, fromDate: '2009-01-01', toDate: '2021-12-31', estrategias: ['1'] }).motivo), 'el S&P 500 entero: su petición y desde cuándo hay miembros')
  const R1 = B.universoNdx([{ simbolo_yahoo: 'D', nombre: 'Vieja', desde: '2010-01-01', hasta: '2013-01-01', excluido_motivo: 'sin precios: de otra' }, { simbolo_yahoo: 'D', nombre: 'Nueva', desde: '2020-01-01', hasta: null }, { simbolo_yahoo: 'Q', nombre: 'Q', desde: '2010-01-01', hasta: null, excluido_motivo: 'sin precios: 1 de 900' }], new Set(['D', 'Q']), '2012-01-01', '2021-12-31')
  ok(txt(R1.mascara) === '{"D":[["2020-01-01","9999-12-31"]]}' && R1.sinPrecios.join() === 'Q' && R1.total === 2, 'un símbolo con los precios de otra empresa no se compra en ese tramo, y cuenta como que falta')
  const Sp = require(R + '/scripts/universoSp500.js'), mo = (velas, m = {}) => Sp.motivoSinPrecios({ simbolo: 'X', desde: '2010-01-01', velas, sesiones: 1000, ...m })
  ok(mo(1000) === null && mo(600) === null && /599 de 1000/.test(mo(599)) && /otra empresa/.test(mo(1000, { simbolo: 'EP' })), 'los precios valen si cubren el 60 % de su paso por el índice')
  const cw = Sp.leeCambiosSp('{| id="changes"\n|-\n! a\n|-\n| May 3, 2021\n|| {{NyseSymbol|AAA}} <!-- no tocar -->\n|| [[Alfa]]\n|BBB\n|[[Beta]]\n|Market cap.<ref>x</ref>\n|-\n|May 1, 2020||BRK-B||[[C]]|| || ||Alta\n|}').cambios
  ok(cw.length === 2 && cw[0].fecha === '2021-05-03' && cw[0].alta === 'AAA' && cw[0].baja === 'BBB' && cw[1].alta === 'BRK.B' && cw[1].baja === null, 'lee la tabla de cambios de Wikipedia en sus dos formatos')
  const mil = Array.from({ length: 1003 }, (_, i) => ({ simbolo: 'S' + i })), cs = await B.cargaUniversoBt('sp500_todo', { url: 'u', headers: {}, fetch: async u => { const [, l, o] = u.match(/limit=(\d+)&offset=(\d+)/).map(Number); if (/miembros/.test(u)) pag.push(u.match(/indice=eq\.(\w+)/)[1] + o); return { ok: true, json: async () => mil.slice(o, o + l) } } })
  ok(cs.miembros.length === 1003 && cs.conPrecios.length === 1003 && pag.join() === 'SP5000,SP5001000', 'lee sus miembros enteros, en dos páginas: ' + pag.join())
  const cae = await B.cargaUniversoBt('sp500_todo', { url: 'u', headers: {}, fetch: async () => ({ ok: false }) }).catch(x => x.message); ok(/No se pudo leer/.test(cae), 'si la base falla, lo dice')

  // El panel: sin `vistas` (el plan), el selector de siempre; con ellas, las opciones nuevas y cuántas empresas faltan.
  const React = require('react'), { renderToString } = require('react-dom/server'), PU = require(R + '/components/backtesting/PanelUniverso.js'), PV = require(R + '/components/backtesting/PanelValores.js')   // §496: en el Backtesting, el botón «Valores»
  const pinta = (p, C = PU.default) => renderToString(React.createElement(C, { mcUniversoDatos: { ndx_todo: datos }, setMcUniverso() {}, setMcUniversoDatos() {}, ...p }))
  const h = pinta({ mcUniverso: 'ndx_todo', vistas: [{ id: 7, nombre: 'Buenas' }], estado: e1, mcSelected: [], mcSearch: '', watchlist: [], wlLists: [] }, PV.default).replace(/<!-- -->/g, '')
  ok(/Faltan los precios de 1 de las 6 empresas/.test(h) && h.includes(B.INDICES_BT.ndx_todo.nombre) && !h.includes('<select') && pinta({ mcUniverso: 'manual' }).includes('<select') && !pinta({ mcUniverso: 'manual' }).includes('entero') && PU.opcionesUniverso([{ id: 7, nombre: 'Buenas' }]).some(o => o.valor === 'vista:7' && o.texto === 'Vista «Buenas»'), 'el selector del Backtesting lleva lo nuevo; el del plan sigue igual')

  // El servidor: velas inventadas, la estrategia compra con el cierre sobre su media de 3 (de estado) y no vende hasta el final.
  const dias = []; for (let k = 0, x = Date.parse('2020-01-01T00:00:00Z'); dias.length < 330; k++, x += 86400000) { const w = new Date(x).getUTCDay(); if (w && w < 6) dias.push(new Date(x).toISOString().slice(0, 10)) }
  const serie = (f) => { const ts = dias.map(q => Date.parse(q + 'T13:30:00Z') / 1000), c = dias.map((_, k) => f(k)); return { meta: { firstTradeDate: ts[0], currentTradingPeriod: { regular: { start: ts.at(-1), end: ts.at(-1) + 23400 } } }, timestamp: ts, quote: { open: c.map((_, k) => f(Math.max(0, k - 1))), high: c.map((_, k) => Math.max(f(k), f(Math.max(0, k - 1)))), low: c.map((_, k) => Math.min(f(k), f(Math.max(0, k - 1)))), close: c, volume: c.map(() => 1000) } } }
  E.estado.foto = { AAA: serie(k => 100 + k), BBB: serie(k => 100 + k * 2), QQQ: serie(k => 200 + k), '^GSPC': serie(k => 3000 + k) }
  E.estado.enCurso = false; for (const s of Object.keys(E.estado.foto)) E.llenaCache(s, { desde: '2020-01-01' })
  const H = require(R + '/pages/api/multibacktest.js').default
  const entra = dias[200], pideS = async (universo) => { const r = await E.llama(H, { symbols: ['AAA', 'BBB'], modoAsig: 'concentrado', weights: {}, cfg: { capitalIni: 10000, years: null, fromDate: dias[60], toDate: dias.at(-1), sizeRules: { maxPosiciones: 2 } }, definicionEditor: DEF, paramsEditor: {}, isNoStrategy: false, filtros: [], intervalo: 'diario', comisiones: { compra: 0, venta: 0, porcentaje: 0 }, universo }); if (r.status !== 200) console.log('     ', r.status, String(r.cuerpo).slice(0, 700)); return { s: r.status, j: JSON.parse(r.cuerpo) } }
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } } }, stops: [{ id: 'inicial', tipo: 'porcentaje', pct: 50, motivo: 'stop' }], salidas: [] }
  const masc = { AAA: [[dias[0], '9999-12-31']], BBB: [[entra, '9999-12-31']] }
  const r1 = await pideS({ regla: 'indice', n: null, nombre: 'Nasdaq-100 entero, el de cada momento', conReferencias: true, mascara: masc, elegidos: { 2020: ['AAA'], 2021: ['AAA', 'BBB'] } })
  const ops = (r1.j.allTrades || []).map(o => `${o.symbol} ${o.entryDate}`)
  ok(r1.s === 200 && txt(ops) === txt([`AAA ${dias[60]}`, `BBB ${entra}`]), `la señal ya dada compra BBB el día en que entra en la lista (${entra}; §433: AAA, el primer día del periodo): ${ops.join(' · ') || r1.j.error}`)
  ok(r1.j.universo?.nombre?.startsWith('Nasdaq-100 entero') && r1.j.universo.qqqBHCurve?.length > 0 && r1.j.universo.bhUniversoCurve?.length > 0, 'con su nombre, el Buy&Hold del QQQ y el de los miembros')
  const r2 = await pideS({ regla: 'vista', n: 7, nombre: 'Vista «Buenas»', conReferencias: true, mascara: masc, elegidos: {} })
  ok(r2.j.universo?.qqqBHCurve?.length > 0 && r2.j.universo.bhUniversoCurve?.length === 0 && txt(r2.j.allTrades) === txt(r1.j.allTrades), 'una vista: las mismas operaciones, con el QQQ y sin Buy&Hold del universo')
  const r3 = await pideS({ regla: 'vista', n: 7, mascara: masc, elegidos: {} })
  ok(r3.s === 200 && r3.j.universo === undefined, 'en los planes (sin conReferencias), la respuesta de siempre')
  console.log(fallos ? `universo-backtesting: ${fallos} FALLOS` : 'universo-backtesting: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })

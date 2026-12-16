// scripts/comprobaciones/estructura.js — §406: la condición «Cambio de estructura alcista» (lib/condiciones/estructura.js), su fila en
// «Oportunidades», las alertas, el gráfico y la orden y el stop del patrón. 1) Cuentas a mano con las velas del ejemplo de libro de la
// galería (lib/screener/galeria.js: tramos rectos con mechas de 0,60). 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base
// local (los dos que Sergi dio por buenos el 16/12: COO y ODFL).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// [símbolo, señal, compra, a qué precio, stop]
const CASOS = [['COO', '2026-10-16', '2026-10-19', 58.25, 53.71], ['ODFL', '2026-03-25', '2026-03-26', 190.52, 177.91]]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/condiciones/estructura.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js'), A = require(R + '/lib/alertas/patrones.js'), G = require(R + '/lib/screener/galeria.js')
  const PO = require(R + '/lib/condiciones/patronOrden.js'), PG = require(R + '/lib/patronesGrafico.js')
  const cond = K.CONDICIONES_NIVEL.cambioEstructura
  const P = (x = {}) => ({ momento: 'rompe', swing: 3, caida: 8, riesgo: 8, volumen: 0, ...x })

  // ── 1 · A mano, con el libro. Cierres en tramos rectos: 90 → 104 (vela 40) → 96 (48) → 110 (60) → 92 (74) → 100 (84) → 95 (92) → 99,6 (96);
  //   máximo = cierre + 0,60 y mínimo = cierre − 0,60. Swings: máximo A en la 60 (110,60), mínimo más bajo X en la 74 (91,40 < 95,40 de la 48),
  //   máximo más bajo B en la 84 (100,60), mínimo más alto Y en la 92 (94,40 > 91,40). Bajada (110,60 − 91,40) ÷ 110,60 = 17,4 %.
  //   97: cierra a 100,80 > 100,60 con máximo 101,50 → SEÑAL, orden en 101,50. 98: máximo 101,10 → la orden BAJA a 101,10. 99: llega a 102 →
  //   compra a 101,10, stop 94,40, riesgo (101,10 − 94,40) ÷ 101,10 = 6,63 %.
  const L = G.ejemploDe('estructura', 'si'), v1 = L.velas, d1 = N.detalleEstructura(v1, P())
  const s1 = d1.senal[97]
  ok(s1 && s1.A === 60 && s1.X === 74 && s1.B === 84 && s1.Y === 92 && s1.nivel === 100.6 && s1.stop === 94.4 && s1.orden === 101.5 && r2(s1.caida * 100) === 17.36,
    `la vela 97 da la señal: A 60, X 74, B 84, Y 92, nivel 100,60, stop 94,40, orden 101,50, bajada 17,36 % (${s1 ? JSON.stringify([s1.A, s1.X, s1.B, s1.Y, s1.nivel, s1.stop, s1.orden]) : 'sin señal'})`)
  ok(d1.formada[97]?.entrada === 101.5 && d1.formada[98]?.entrada === 101.1, 'al cierre de la 97 la orden va en 101,50; al de la 98 (máximo 101,10), baja a 101,10')
  const x1 = d1.rompe[99]
  ok(L.dia === 99 && x1 && x1.entrada === 101.1 && x1.hueco === false && r2(x1.riesgo * 100) === 6.63, `la 99 compra a 101,10, riesgo 6,63 % (${x1 ? `${x1.entrada}, ${r2(x1.riesgo * 100)} %` : 'no compra'})`)
  ok(d1.senal.filter(Boolean).length === 1 && d1.rompe.filter(Boolean).length === 1, 'una sola señal y una sola compra en todo el ejemplo')
  const cambia = (k, b) => v1.map((x, i) => i === k ? { ...x, ...b } : x)
  ok(!N.detalleEstructura(cambia(97, { close: 100.4 }), P()).senal[97], 'si la 97 cierra a 100,40 (bajo 100,60) aunque su mecha llegue a 101,50: no hay señal')
  { const d = N.detalleEstructura(cambia(98, { low: 94.3, close: 95 }), P()); ok(d.senal[97] && !d.rompe[99] && !d.formada[98], 'si la 98 toca el stop (mínimo 94,30 ≤ 94,40), la orden se cancela') }
  ok(cond.serie(v1, P({ caida: 18 }))[99] === false && cond.serie(v1, P({ caida: 17 }))[99] === true, 'con «bajada ≥ 18 %» no lo ve (17,4 %); con 17 %, sí')
  ok(cond.serie(v1, P({ riesgo: 6.5 }))[99] === false, 'con riesgo máximo del 6,5 %, el 6,63 % no compra')
  ok(cond.serie(v1, P({ momento: 'formada' }))[98] === true && cond.serie(v1, P({ momento: 'formada' }))[99] === false, '«señal dada, orden puesta» la 97 y la 98, ya no la 99')
  { const n = G.ejemploDe('estructura', 'no'), d = N.detalleEstructura(n.velas, P()); ok(!d.senal.some(Boolean) && !d.rompe.some(Boolean), 'el «no» de la galería (cierra bajo el nivel y baja): ninguna señal') }
  // Swings: un máximo de swing se conoce 3 velas después; con iguales a la derecha también vale, a la izquierda no.
  { const h = [1, 2, 3, 5, 4, 5, 2, 1, 0], l = h.map(x => x - 1), s = N.swingsDe(h, l, 3)
    ok(s.alto.join() === '3', `swings: con máximos 1 2 3 5 4 5 2 1 0, el máximo de swing es la vela 3 (la 5 iguala a la 3 por la izquierda y no cuenta) (${s.alto.join()})`) }

  // ── 1b · «Oportunidades», alertas, gráfico y la orden del patrón
  const ap = O.oportunidadesDe(v1.slice(0, 99)).oportunidades.filter(o => o.setup === 'estructura'), hoy = O.oportunidadesDe(v1.slice(0, 100)).oportunidades.filter(o => o.setup === 'estructura')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && ap[0].entrada === 101.1 && ap[0].stop === 94.4 && ap[0].estructura.haceVelas === 1 && ap[0].estructura.bajadas === 1,
    '«Oportunidades», la víspera: «A punto», orden 101,10 (bajada una vez), stop 94,40')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].estructura.fechaA === v1[60].date && hoy[0].estructura.fechaY === v1[92].date && hoy[0].quitado === null, '«Oportunidades», el 99: «Han roto hoy», con sus cuatro swings')
  ok(A.claveFila(ap[0]) === A.claveFila(hoy[0]) && A.claveFila(hoy[0]) === `estructura|${v1[97].date}` && A.SETUPS_PATRON.includes('estructura'), 'alertas: la misma señal la víspera y el día de la compra')
  ok(O.filtroValeEn('estructura', 'seca') === false && O.filtroValeEn('estructura', 'vol') === true, 'filtros ⚙: sin «volumen seco dentro» (no hay caja); con «volumen al romper»')
  const g = PG.patronesDelGrafico(v1.slice(0, 100), {})
  ok(g.marcas.some(m => m.time === v1[99].date && m.text === 'Estructura') && g.segmentos.some(s => s.color === PG.COLORES_PATRON.estructura && s.desde === v1[84].date && s.hasta === v1[97].date && s.y0 === 100.6 && s.y1 === 100.6),
    'gráfico: ▲ «Estructura» el 99 y el nivel 100,60 de la 84 a la 97')
  const np = PO.nivelesPatron(v1, 'cambioEstructura', {})
  ok(np && np.rompe[99]?.entrada === 101.1 && np.rompe[99]?.stop === 94.4 && np.marca[98] === 94.4, 'orden y stop del patrón: compra el 99 a 101,10 con stop 94,40')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.cambioEstructura?.grupo === 'rupturas' && rup.includes('cambioEstructura'), 'con su ficha en «Rupturas»')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ swing: 0 })).length > 0, 'valida: swings de 0 velas no')
  ok(cond.frase(P()).startsWith('salta la orden de un cambio de estructura alcista'), `frase: «${cond.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const [s, fs, fc, px, stop] of CASOS) {
    const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '2024-06-01' and fecha <= '${fc}' order by fecha`)
    const i = v.length - 1, y = N.detalleEstructura(v, P()).rompe[i]
    ok(v[i]?.date === fc && y && v[y.t].date === fs && r2(y.entrada) === px && r2(y.stop) === stop,
      `Estructura · ${s}: señal ${fs} y compra ${fc} a ${px}, stop ${stop} → ${y ? `señal ${v[y.t].date}, ${r2(y.entrada)}, stop ${r2(y.stop)}, riesgo ${r2(y.riesgo * 100)} %` : 'no compra'}`)
  }
  console.log(fallos ? `estructura: ${fallos} fallo(s)` : 'estructura: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

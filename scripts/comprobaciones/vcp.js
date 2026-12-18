// scripts/comprobaciones/vcp.js — §409: la condición «VCP» (lib/condiciones/vcp.js), su fila en «Oportunidades», las alertas, el gráfico y la
// orden y el stop del patrón. 1) Cuentas a mano con las velas del ejemplo de libro de la galería (lib/screener/galeria.js: tramos rectos con
// mechas de 0,60). 2) Ficha del catálogo. 3) Los CASOS con precios reales de la base local (los tres que Sergi dio por buenos el 18/12).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// [símbolo, señal, compra, a qué precio, stop, hondos de las contracciones en %] (las cifras del prototipo del 18/12)
const CASOS = [['RMD', '2021-06-09', '2021-06-10', 215.5, 202, '20.1,12.1,3.9'], ['APH', '2024-10-24', '2024-10-25', 35.21, 33.01, '22.6,14.9,7.6,3.6'],
  ['MA', '2021-02-23', '2021-02-24', 354.28, 328.77, '23.4,13.1,6']]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/condiciones/vcp.js'), T = require(R + '/lib/builder/tarjetas.js')
  const O = require(R + '/lib/screener/oportunidades.js'), A = require(R + '/lib/alertas/patrones.js'), G = require(R + '/lib/screener/galeria.js')
  const PO = require(R + '/lib/condiciones/patronOrden.js'), PG = require(R + '/lib/patronesGrafico.js'), SG = require(R + '/components/ScreenerGaleria.js')
  const cond = K.CONDICIONES_NIVEL.vcp
  const P = (x = {}) => ({ momento: 'rompe', contracciones: 2, volumen: 1.3, riesgo: 8, ...x })

  // ── 1 · A mano, con el libro. Cierres en tramos rectos (máximo = cierre + 0,60, mínimo = cierre − 0,60): 50 → 92 (vela 200) → 99,40 (210,
  //   máximo 100 = P) → 80,60 (230, mínimo 80) → 97,40 (245, máximo 98) → 88,80 (255, mínimo 88,20) → 96,40 (265, máximo 97) → 92,75 (272,
  //   mínimo 92,15) → 96,20 (276). Contracciones: (100 − 80) ÷ 100 = 20 %, (98 − 88,20) ÷ 98 = 10 %, (97 − 92,15) ÷ 97 = 5 %: cada una la mitad.
  //   Pivote 97, stop 92,15. Volumen: 1 millón hasta la 244, 0,8 hasta la 264 y 0,6 después; la media de 50 antes de la 277 es (18 × 1 + 20 ×
  //   0,8 + 12 × 0,6) ÷ 50 = 0,824 millones, y la 277 tiene 2 millones: × 2,43. La 277 cierra a 97,50 > 97 con máximo 98: SEÑAL, orden en 98.
  //   La 278 llega a 98,60: compra a 98, riesgo (98 − 92,15) ÷ 98 = 5,97 %.
  const L = G.ejemploDe('vcp', 'si'), v1 = L.velas, d1 = N.detalleVcp(v1, P())
  const s1 = d1.senal[277]
  ok(s1 && s1.p === 210 && s1.f === 276 && s1.P === 100 && s1.C.map(c => `${c.h}-${c.l}`).join() === '210-230,245-255,265-272' && s1.pivote === 97 && s1.stop === 92.15 && s1.orden === 98,
    `la vela 277 da la señal: base 210–276, contracciones 210→230, 245→255, 265→272, pivote 97, stop 92,15, orden 98 (${s1 ? JSON.stringify([s1.p, s1.f, s1.C.map(c => [c.h, c.l]), s1.pivote, s1.stop, s1.orden]) : 'sin señal'})`)
  ok(s1 && s1.C.map(c => r2(c.hondo * 100)).join() === '20,10,5' && r2(s1.volSenal) === 2.43, 'contracciones −20 %, −10 %, −5 % y volumen de la señal × 2,43')
  ok(d1.formada[277]?.entrada === 98, 'al cierre de la 277 la orden va en 98')
  const x1 = d1.rompe[278]
  ok(L.dia === 278 && x1 && x1.entrada === 98 && x1.hueco === false && r2(x1.riesgo * 100) === 5.97, `la 278 compra a 98, riesgo 5,97 % (${x1 ? `${x1.entrada}, ${r2(x1.riesgo * 100)} %` : 'no compra'})`)
  ok(d1.senal.filter(Boolean).length === 1 && d1.rompe.filter(Boolean).length === 1, 'una sola señal y una sola compra en todo el ejemplo')
  const cambia = (k, b) => v1.map((x, i) => i === k ? { ...x, ...b } : x)
  ok(!N.detalleVcp(cambia(277, { close: 96.9 }), P()).senal[277], 'si la 277 cierra a 96,90 (bajo el pivote) aunque su mecha llegue a 98: no hay señal')
  { const d = N.detalleVcp(cambia(278, { high: 97.9, low: 92.1, close: 95 }), P()); ok(d.senal[277] && !d.rompe.some(Boolean), 'si la 278 no llega a 98 y toca el stop (mínimo 92,10 ≤ 92,15), la orden se cancela') }
  ok(cond.serie(v1, P({ contracciones: 4 }))[278] === false && cond.serie(v1, P({ contracciones: 3 }))[278] === true, 'con «contracciones ≥ 4» no lo ve (tiene 3); con 3, sí')
  ok(cond.serie(v1, P({ volumen: 2.5 }))[278] === false && cond.serie(v1, P({ volumen: 2.4 }))[278] === true, 'con volumen ≥ 2,5 no lo ve (× 2,43); con 2,4, sí')
  ok(cond.serie(v1, P({ riesgo: 5 }))[278] === false, 'con riesgo máximo del 5 %, el 5,97 % no compra')
  ok(cond.serie(v1, P({ momento: 'formada' }))[277] === true && cond.serie(v1, P({ momento: 'formada' }))[278] === false, '«señal dada, orden puesta» la 277, ya no la 278')
  { const n = G.ejemploDe('vcp', 'no'), d = N.detalleVcp(n.velas, P()); ok(!d.senal.some(Boolean) && !d.rompe.some(Boolean), 'el «no» de la galería (sin volumen fuerte): ninguna señal')
    ok(N.detalleVcp(n.velas, P({ volumen: 0 })).rompe[278], 'y con «volumen 0» (no se mira) sí la ve') }
  // El zigzag: un rebote dentro de una caída se junta con ella; una pausa en la subida no cuenta.
  { const h = [100, 99, 96, 95, 96, 90, 91, 95, 94, 96, 98, 95, 93, 96], l = h.map(x => x - 0.5)
    const C = N.contraccionesVcp(h, l, 0, h.length - 1).map(c => `${c.h}-${c.l}`).join()
    ok(C === '0-5,10-12', `zigzag: el rebote de la 3 a la 4 (95 → 96) queda dentro de la caída 0→5, y la pausa 7→8 (95 → 94) en la subida no cuenta (${C})`) }

  // ── 1b · «Oportunidades», alertas, gráfico y la orden del patrón
  const ap = O.oportunidadesDe(v1.slice(0, 278)).oportunidades.filter(o => o.setup === 'vcp'), hoy = O.oportunidadesDe(v1.slice(0, 279)).oportunidades.filter(o => o.setup === 'vcp')
  ok(ap.length === 1 && ap[0].lista === 'aPunto' && ap[0].entrada === 98 && ap[0].stop === 92.15 && ap[0].vcp.haceVelas === 0 && ap[0].vcp.contracciones.length === 3 && ap[0].vcp.pivote === 97,
    '«Oportunidades», la víspera: «A punto», orden 98, stop 92,15, 3 contracciones, pivote 97')
  ok(hoy.length === 1 && hoy[0].lista === 'rompe' && hoy[0].vcp.fechaP === v1[210].date && hoy[0].vcp.contracciones[0].fechaL === v1[230].date && hoy[0].quitado === null,
    '«Oportunidades», el 278: «Han roto hoy», con el zigzag desde la 210')
  ok(A.claveFila(ap[0]) === A.claveFila(hoy[0]) && A.claveFila(hoy[0]) === `vcp|${v1[277].date}` && A.SETUPS_PATRON.includes('vcp'), 'alertas: la misma señal la víspera y el día de la compra')
  ok(O.filtroValeEn('vcp', 'seca') === true && O.filtroValeEn('vcp', 'vol') === true, 'filtros ⚙: con «volumen seco dentro» (la base) y «volumen al romper»')
  const g = PG.patronesDelGrafico(v1.slice(0, 279), {})
  ok(g.marcas.some(m => m.time === v1[278].date && m.text === 'VCP') && g.segmentos.some(s => s.color === PG.COLORES_PATRON.vcp && s.desde === v1[210].date && s.hasta === v1[230].date && s.y0 === 100 && s.y1 === 80)
    && g.segmentos.some(s => s.color === PG.COLORES_PATRON.vcp && s.discontinuo && s.desde === v1[265].date && s.hasta === v1[277].date && s.y0 === 97),
    'gráfico: ▲ «VCP» el 278, el zigzag (de 100 a 80 entre la 210 y la 230) y el pivote 97 discontinuo hasta la señal')
  const np = PO.nivelesPatron(v1, 'vcp', {})
  ok(np && np.rompe[278]?.entrada === 98 && np.rompe[278]?.stop === 92.15 && np.marca[277] === 92.15 && PO.PATRONES_ORDEN.vcp, 'orden y stop del patrón: compra el 278 a 98 con stop 92,15')
  ok(PG.CONDICIONES_PATRON.vcp && PG.patronesDeRegla({ entrada: { senal: { c: 'vcp', p: {} } } }).length === 1, 'aviso de estrategia semanal: el VCP cuenta como patrón')
  ok(SG.desdeCaso('2021-06-10', '2026-12-18') === '2018-06-10' && SG.desdeCaso('2025-03-01', '2026-12-18') === null, 'galería: un caso de 2021 pide sus velas desde 2018; uno de 2025, las de siempre')

  // ── 2 · Catálogo ──
  const rup = T.GRUPOS.find(g => g.id === 'rupturas')?.conds || []
  ok(F.FICHAS.vcp?.grupo === 'rupturas' && rup.includes('vcp'), 'con su ficha en «Rupturas»')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ contracciones: 0 })).length > 0, 'valida: al menos 1 contracción')
  ok(cond.frase(P()).startsWith('salta la orden de un VCP'), `frase: «${cond.frase(P())}»`)

  // ── 3 · Casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  const velasDe = (s, hasta) => sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '${Number(hasta.slice(0, 4)) - 3}-01-01' and fecha <= '${hasta}' order by fecha`)
  for (const [s, fs, fc, px, stop, hondos] of CASOS) {
    const v = await velasDe(s, fc)
    const i = v.length - 1, y = N.detalleVcp(v, P()).rompe[i]
    ok(v[i]?.date === fc && y && v[y.t].date === fs && r2(y.entrada) === px && r2(y.stop) === stop && y.C.map(c => Math.round(c.hondo * 1000) / 10).join() === hondos,
      `VCP · ${s}: señal ${fs} y compra ${fc} a ${px}, stop ${stop}, contracciones ${hondos} → ${y ? `señal ${v[y.t].date}, ${r2(y.entrada)}, stop ${r2(y.stop)}, ${y.C.map(c => Math.round(c.hondo * 1000) / 10).join()}, riesgo ${r2(y.riesgo * 100)} %, volumen × ${r2(y.volSenal)}` : 'no compra'}`)
  }
  console.log(fallos ? `vcp: ${fallos} fallo(s)` : 'vcp: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

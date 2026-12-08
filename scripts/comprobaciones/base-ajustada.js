// scripts/comprobaciones/base-ajustada.js — §348: la condición «Ruptura de base ajustada» (lib/condiciones/baseAjustada.js).
// 1) Cuentas a mano con velas inventadas. 2) Ficha del catálogo, valida y frase. 3) Los CASOS del setup con precios reales de la base
// local (los ejemplos de las capturas de Sergi del 08/12): cada uno debe saltar, o no, en su día. Si un día se cambia la regla y un
// caso deja de salir, sale aquí en rojo.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const r2 = (x) => Math.round(x * 100) / 100

// Los casos del setup: símbolo, día y si la ruptura debe saltar ese día. HTHT rompió primero el 06/11 y el 16/11 volvió a romper (
// solo 6 velas después): la primera cuenta y la segunda no (la regla cuenta la primera vez en 10 velas). KARO, el 02/12, rompía una directriz bajista bajo su SMA 50: no es este setup.
const CASOS = [
  { s: 'VCEL', fecha: '2026-11-24', salta: true },
  { s: 'HTHT', fecha: '2026-11-06', salta: true },
  { s: 'HTHT', fecha: '2026-11-16', salta: false },
  { s: 'USFD', fecha: '2026-11-27', salta: true },
  { s: 'ONC', fecha: '2026-11-27', salta: true },
  { s: 'KARO', fecha: '2026-12-02', salta: false },
]

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), B = require(R + '/lib/condiciones/baseAjustada.js')
  const T = require(R + '/lib/builder/tarjetas.js')
  const cond = K.CONDICIONES_NIVEL.baseAjustada
  const P = (extra = {}) => ({ momento: 'rompe', velasMin: 5, velasMax: 25, ancho: 8, cerca: 10, sma: 50, riesgo: 8, volumen: 0, ...extra })

  // ── 1 · A mano. Velas 0–59: subida (cierre 50 + t, máximo +1, mínimo −1): la vela 59 cierra a 109 con máximo 110. Velas 60–69: caja
  //   (máximo 108, mínimo 100, cierre 104) = 10 velas, ancho 8 ÷ 108 = 7,41 %. Con 11 entraría la 59 (máximo 110): 10 ÷ 110 = 9,09 %, no.
  //   Al cierre de 69: máximo de 52 semanas 110 → 108 ≥ 99 ✓; SMA 50 = (70 + … + 109 [40 cierres, media 89,5] + 10 × 104) ÷ 50 = 92,4 <
  //   104 ✓; riesgo 7,41 % ✓ → FORMADA (10 velas, 100–108). Vela 70: abre 107,5 y llega a 110 > 108 → ROMPE, entrada 108, riesgo 7,41 %.
  const vela = (t, o, h, l, c, v = 1e6) => ({ date: new Date(Date.UTC(2024, 0, 1) + t * 864e5).toISOString().slice(0, 10), open: o, high: h, low: l, close: c, volume: v })
  const base = (dia70 = [107.5, 110, 106, 109], vol70 = 2e6, resto = []) => {
    const v = []
    for (let t = 0; t < 60; t++) v.push(vela(t, 50 + t, 51 + t, 49 + t, 50 + t))
    for (let t = 60; t < 70; t++) v.push(vela(t, 104, 108, 100, 104))
    v.push(vela(70, ...dia70, vol70))
    resto.forEach((x, k) => v.push(vela(71 + k, ...x)))
    return v
  }
  const v1 = base()
  const d1 = B.detalleBase(v1, P())
  ok(d1.formada[69] && d1.formada[69].n === 10 && d1.formada[69].techo === 108 && d1.formada[69].suelo === 100, `formada al cierre de 69: caja de 10 velas 100–108 (${JSON.stringify(d1.formada[69])})`)
  ok(cond.serie(v1, P({ momento: 'formada' }))[69] === true && cond.serie(v1, P({ momento: 'formada' }))[63] === false && cond.serie(v1, P({ momento: 'formada' }))[64] === true,
    'formada: en 63 no (5 velas 59–63 llevan el 110: 9,09 %), en 64 sí (60–64, 5 velas)')
  const s1 = cond.serie(v1, P())
  ok(s1[70] === true && s1.slice(0, 70).every(x => x !== true), 'rompe en la vela 70 y en ninguna antes')
  ok(r2(d1.rompe[70].entrada) === 108 && r2(d1.rompe[70].riesgo * 100) === 7.41 && d1.rompe[70].hueco === false && d1.rompe[70].volRel === 2,
    `ruptura de 70: entrada 108, stop 100, riesgo 7,41 %, sin hueco, volumen ×2 (${JSON.stringify(d1.rompe[70])})`)
  ok(cond.serie(v1, P({ momento: 'formada' }))[58] === null && cond.serie(v1, P({ momento: 'formada' }))[59] === true && cond.serie(v1, P())[59] === null && cond.serie(v1, P())[60] === false,
    'formada: sin dato hasta la vela 58, se mira desde la 59; la ruptura, desde la 60')
  // Hueco: abre a 109 → entrada 109, riesgo 9 ÷ 109 = 8,26 % > 8 %: no cuenta. Con riesgo 8,3 %, sí.
  const v2 = base([109, 111, 108.5, 110])
  ok(cond.serie(v2, P())[70] === false && cond.serie(v2, P({ riesgo: 8.3 }))[70] === true && B.detalleBase(v2, P({ riesgo: 8.3 })).rompe[70].hueco === true,
    'con hueco a 109: riesgo 8,26 % → no con 8 %, sí con 8,3 % (entrada 109)')
  // Volumen: ×2 → con 2 sí, con 2,5 no.
  ok(cond.serie(v1, P({ volumen: 2 }))[70] === true && cond.serie(v1, P({ volumen: 2.5 }))[70] === false, 'volumen ×2: pasa con «≥ 2», no con «≥ 2,5»')
  // Lejos del máximo: con «a menos de un 1 %», 108 < 110 × 0,99 = 108,9 → no.
  ok(cond.serie(v1, P({ cerca: 1 }))[70] === false && cond.serie(v1, P({ cerca: 2 }))[70] === true, 'techo 108 frente a 110: a menos de un 2 % sí (107,8), de un 1 % no (108,9)')
  // Bajo su media: con SMA 5 al cierre de 69 = 104 = el cierre: no está por encima → no.
  ok(cond.serie(v1, P({ sma: 5 }))[70] === false, 'con SMA 5 (= 104, igual al cierre) no está por encima: no rompe')
  // Caja más ancha que lo permitido: con ancho 7 %, la caja 100–108 (7,41 %) no vale.
  ok(cond.serie(v1, P({ ancho: 7 }))[70] === false, 'con ancho 7 % la caja de 7,41 % no vale')
  // La primera en 10 velas: tras romper en 70, vuelve a la caja 71–75 y rompe otra vez en 76 (6 velas después): no cuenta.
  const caja = [104, 108, 100, 104], v3 = base(undefined, undefined, [caja, caja, caja, caja, caja, [107.5, 110, 106, 109]])
  const d3 = B.detalleBase(v3, P())
  ok(d3.serieF[75] === true && d3.serieR[76] === false && d3.serieR[70] === true, `rompe en 70; en 76 la base vuelve a romper pero 6 velas después: no cuenta (${d3.serieR[76]})`)

  // ── 2 · Catálogo ──
  ok(F.FICHAS.baseAjustada?.grupo === 'rupturas' && T.GRUPOS.find(g => g.id === 'rupturas')?.conds.includes('baseAjustada'), 'ficha en el grupo «Rupturas» del catálogo')
  ok(cond.valida(P()).length === 0 && cond.valida(P({ velasMin: 30 })).length > 0, 'valida: 5 a 25 sí; 30 a 25 no')
  ok(cond.calentamiento(P()) === 253, 'calentamiento 253 velas (52 semanas)')
  ok(cond.frase(P()).startsWith('rompe por arriba una caja de 5 a 25 velas') && cond.frase(P({ momento: 'formada' })).startsWith('ha formado una caja'), `frases: «${cond.frase(P())}»`)

  // ── 3 · Los casos con precios reales ──
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const caso of CASOS) {
    const filas = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${caso.s}' and fecha >= '2024-06-01' and fecha <= '${caso.fecha}' order by fecha`)
    const i = filas.length - 1
    if (i < 0 || filas[i].date !== caso.fecha) { ok(false, `${caso.s} ${caso.fecha}: no hay vela de ese día en la base`); continue }
    const d = B.detalleBase(filas, P()), x = d.rompe[i]
    const txt = x ? `entrada ${r2(x.entrada)}, stop ${r2(x.suelo)}, riesgo ${r2(x.riesgo * 100)} %, caja de ${x.n} velas` : 'no salta'
    ok(!!x === caso.salta, `${caso.s} ${caso.fecha}: ${caso.salta ? 'debe saltar' : 'no debe saltar'} → ${txt}`)
  }
  console.log(fallos ? `base-ajustada: ${fallos} fallo(s)` : 'base-ajustada: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

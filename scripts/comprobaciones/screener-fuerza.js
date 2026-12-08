// scripts/comprobaciones/screener-fuerza.js — docs/screener.md §31: el filtro «Fuerza relativa (percentil)» del screener (asesor de
// entradas). Cuentas a mano: los cierres de 3, 6, 9 y 12 meses, la rentabilidad ponderada (= la del catálogo, lib/fuerzaRelativa.js),
// el percentil entre las empresas con la fecha de precios de la mayoría, el filtro en una vista y en una foto vieja (no se aplica).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, e = 1e-9) => a != null && Math.abs(a - b) <= e

;(async () => {
  await C0.prepara(); C0.registra(R)
  const T = require(R + '/lib/screener/tecnico.js'), FR = require(R + '/lib/fuerzaRelativa.js'), F = require(R + '/lib/screener/filtros.js')
  const V = require(R + '/lib/screener/vista.js'), EF = require(R + '/lib/screener/enFecha.js'), O = require(R + '/lib/screener/opciones.js')

  // ── 1 · A mano. 253 velas a 100, salvo los cinco puntos: hace 12 meses (vela 0) 100; hace 9 (vela 63) 108 (+8 %); hace 6 (126) 105,84
  //   (−2 %); hace 3 (189) 111,132 (+5 %); hoy (252) 122,2452 (+10 %). Ponderada: 0,4 × 10 + 0,2 × 5 + 0,2 × (−2) + 0,2 × 8 = 6,2 %.
  const dia = (i) => new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10)
  const puntos = { 0: 100, 63: 108, 126: 105.84, 189: 111.132, 252: 122.2452 }
  const velas = Array.from({ length: 253 }, (_, i) => ({ date: dia(i), open: 100, high: 101, low: 99, close: puntos[i] ?? 100, volume: 1000 }))
  const t = T.tecnicoDe(velas)
  ok(t.cierre === 122.2452 && t.cierre3m === 111.132 && t.cierre6m === 105.84 && t.cierre9m === 108 && t.cierre12m === 100, `cierres de hoy, 3, 6, 9 y 12 meses (${t.cierre3m}, ${t.cierre6m}, ${t.cierre9m}, ${t.cierre12m})`)
  const c = T.cifrasTecnicas(t)
  ok(cerca(c.fr, 6.2, 1e-9), `rentabilidad ponderada 6,2 % (sale ${c.fr})`)
  ok(cerca(c.fr, FR.rentabilidadesPonderadas(velas)[252] * 100, 1e-9), 'la misma que la fuerza relativa del catálogo (lib/fuerzaRelativa.js)')
  ok(T.tecnicoDe(velas.slice(1)).cierre12m === null && T.cifrasTecnicas(T.tecnicoDe(velas.slice(1))).fr === null, 'con 252 velas no hay cierre de hace 12 meses: sin dato')
  ok(T.cifrasTecnicas({ fecha: 'F', cierre: 100, cierre3m: 90 }).fr === null, 'un técnico guardado antes (sin los cierres nuevos): sin dato')

  // ── 2 · Percentil. A, B, C, D con 10, 20, 30, 40 el 07/12; E con 50 el 25/11 (otra fecha); F sin dato. Manda el 07/12 (4 frente a 1):
  //   A (0 + 0,5) ÷ 4 = 12,5 · B 37,5 · C 62,5 · D 87,5; E y F sin percentil.
  const e = (s, fr, fecha) => ({ simbolo: s, tecnico: fecha ? { fecha } : null, t: { fr } })
  const l = T.conFuerzaRelativa([e('A', 10, '2026-12-07'), e('B', 20, '2026-12-07'), e('C', 30, '2026-12-07'), e('D', 40, '2026-12-07'), e('E', 50, '2026-11-25'), e('F', null, '2026-12-07')])
  ok(l.map(x => x.t.frPct).join() === '12.5,37.5,62.5,87.5,,' && l[0].t.frN === 4 && l[0].t.frFecha === '2026-12-07', `percentiles 12,5 · 37,5 · 62,5 · 87,5; E (otra fecha) y F sin dato (${l.map(x => x.t.frPct).join()})`)
  const l2 = T.conFuerzaRelativa([e('A', 10, '2026-11-25'), e('B', 20, '2026-11-25'), e('C', 30, '2026-12-07')])
  ok(l2[2].t.frPct === null && l2[0].t.frPct === 25 && l2[1].t.frPct === 75, 'manda la fecha de la mayoría (25/11, 2 de 3), no la más reciente')
  const l3 = T.conFuerzaRelativa([e('A', 10, '2026-12-07'), e('B', 10, '2026-12-07')])
  ok(l3[0].t.frPct === 50, 'dos iguales: (0 + ½ × 2) ÷ 2 = 50')

  // ── 3 · El filtro ──
  const f = F.FILTROS.find(x => x.id === 'frPct')
  ok(f && f.piso === 'T' && f.op === '≥' && f.valor === 80 && f.unidad === 'percentil' && F.RECOMENDADO.frPct && O.FIJAS.frPct, 'filtro del piso Técnico, ≥ 80 por defecto, con «Recomendado» y sus cifras del desplegable')
  const vista = V.vistaNueva({ on: ['frPct'], sectoresFuera: [] })
  const emp = l.map(x => ({ ...x, sector: 'Tecnología', en_sp500: true, m: {}, piezas: {} }))
  const r = F.evaluaVista(emp, vista)
  ok(r.f2.map(x => x.simbolo).join() === 'D' && r.cuantos.frPct === 5, `≥ 80: pasa D (87,5); quita 5 (A, B, C por debajo; E y F sin dato) (${r.f2.map(x => x.simbolo).join()})`)
  ok(f.titulo(emp[3]).includes('mejor que el 88 % de las 4 empresas') && f.titulo(emp[4]).includes('pulsa «Actualizar precios»'), `tooltip: «${f.titulo(emp[3])}»`)

  // ── 4 · En las fotos (el pasado): un campo más; una foto vieja sin él dice que no se aplica ──
  ok(EF.CAMPOS_FOTO.includes('frPct'), 'las fotos nuevas guardan la fuerza relativa')
  const vieja = { campos: EF.CAMPOS_FOTO.filter(x => x !== 'frPct'), datos: {} }
  const ev = EF.evaluaFoto(vieja, [], vista)
  ok(ev.noSeAplican.includes('frPct'), 'en una foto sin ese campo, «no se aplica»')
  console.log(fallos ? `screener-fuerza: ${fallos} fallo(s)` : 'screener-fuerza: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

// scripts/comprobaciones/festivos.js — los festivos de la bolsa de Nueva York en el aviso «Faltan velas» (docs/builder.md §449). Las corre comunes.sh.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const F = require(R + '/lib/festivosNY.js'), A = require(R + '/lib/avisoFechaFinal.js')
  // Los de 2026, del calendario oficial: el 4 de julio cae en sábado (cierra el viernes 3).
  ok(F.festivosNY(2026).join() === '2026-01-01,2026-01-19,2026-02-16,2026-04-03,2026-05-25,2026-06-19,2026-07-03,2026-09-07,2026-11-26,2026-12-25', 'los 10 festivos de 2026')
  ok(!F.esFestivoNY('2021-12-31') && F.festivosNY(2022).length === 9 && F.esFestivoNY('2023-01-02') && !F.esFestivoNY('2021-06-18'), 'Año Nuevo en sábado no se recupera (2022), en domingo pasa al lunes (2023); el 19 de junio, desde 2022')
  const av = (hoy, ultima, intervalo) => A.avisoFechaFinal({ simbolo: 'NVDA', modo: 'hoy', ultima, hoy, intervalo })
  ok(av('2026-12-26', '2026-12-24') === null && av('2026-12-28', '2026-12-24') === null, 'tras Navidad, con la vela del 24 no falta nada (ni el sábado ni el lunes)')
  ok(/hasta el 23\/12\/2026/.test(av('2026-12-26', '2026-12-23')?.texto) && av('2026-12-29', '2026-12-24')?.tipo === 'faltan', 'si falta de verdad (la del 24, o la del 28), avisa')
  ok(av('2026-12-26', '2026-12-21', 'semanal') === null && av('2026-12-26', '2026-12-14', 'semanal')?.tipo === 'faltan', 'en semanal, como antes')
  console.log(fallos ? `festivos: ${fallos} FALLOS` : 'festivos: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })

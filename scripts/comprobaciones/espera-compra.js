// scripts/comprobaciones/espera-compra.js — la espera hasta la primera compra (docs/builder.md §432), a mano. Las corre comunes.sh.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const { esperaCompra: e, textoEspera: t } = require(R + '/lib/esperaCompra.js')
  const a = e({ inicio: '2016-01-04', compra: '2016-03-21', cambio: -0.14 })
  ok(a.dias === 77 && t(a, 'TQQQ') === 'Primera compra el 21/03/2016, 77 días después de empezar. En esa espera, TQQQ bajó un 14,0 %: esa caída se la ahorró la estrategia.', t(a, 'TQQQ'))
  ok(t(e({ inicio: '2016-01-04', compra: '2016-02-03', cambio: 0.105 }), 'X').endsWith('30 días después de empezar. En esa espera, X subió un 10,5 %: esa subida se la perdió la estrategia.'), 'si sube, se la perdió')
  ok(e({ inicio: '2016-01-04', compra: '2016-01-08', cambio: 0.1 }) === null && e({ inicio: '2016-01-04', compra: null }) === null, 'menos de una semana, o sin compras: nada')
  ok(t(e({ inicio: '2016-01-04', compra: '2016-02-03' }), 'X') === 'Primera compra el 03/02/2016, 30 días después de empezar.', 'sin con qué comparar: solo los días')
  console.log(fallos ? `espera-compra: ${fallos} fallos` : 'espera-compra: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.log('✗', e.stack || e); process.exit(1) })

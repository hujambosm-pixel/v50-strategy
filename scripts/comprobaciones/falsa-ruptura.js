// scripts/comprobaciones/falsa-ruptura.js — condición «Falsa ruptura del mínimo» (docs/builder.md §460). Las corre comunes.sh. A mano.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const { falsaRuptura } = require(R + '/lib/condiciones/catalogo.js')
  const hace = (filas) => filas.map(([low, close]) => ({ low, close, high: close + 1 }))
  const p = { dias: 3, izquierda: 2, derecha: 2 }
  // El mínimo 100 está en la vela 2 (con dos más altas a cada lado). La vela 6 (4 después) baja a 99 y cierra a 101.
  const base = [[104, 105], [103, 104], [100, 102], [103, 104], [102, 104], [102, 103], [99, 101], [98, 101]]
  const s = falsaRuptura.serie(hace(base), p)
  ok(s[6] === true, 'baja de 100 (a 99) y cierra a 101, 4 velas después: señal')
  ok(s[7] === false, 'la vela siguiente vuelve a bajar: ya no es la primera')
  ok(s[5] === false, 'sin bajar de 100 no hay señal')
  ok(falsaRuptura.serie(hace([...base.slice(0, 5), [99, 101]]), p)[5] === false, 'a 3 velas del mínimo: no es «más de 3»')
  ok(falsaRuptura.serie(hace([...base.slice(0, 6), [99, 99.5]]), p)[6] === false, 'cierra por debajo de 100: ruptura de verdad, no vale')
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})()

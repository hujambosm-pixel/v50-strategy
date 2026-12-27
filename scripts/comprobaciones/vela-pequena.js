// scripts/comprobaciones/vela-pequena.js — condición «Vela pequeña» (docs/builder.md §459). Las corre comunes.sh. Cifras a mano.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const { velaPequena } = require(R + '/lib/condiciones/catalogo.js')
  // Recorridos: 9 · 3 (justo un tercio) · 1,5 (la anterior mide 3: no) · 0 · 2 (la anterior no tiene recorrido: no).
  const v = [[100, 109], [103, 106], [104, 105.5], [105, 105], [104, 106]].map(([low, high]) => ({ low, high, close: high }))
  const s = velaPequena.serie(v, { n: 3 })
  ok(s[0] == null, 'la primera vela no tiene con qué compararse')
  ok(s[1] === true, '9 → 3: justo un tercio, sí es pequeña')
  ok(s[2] === false, '3 → 1,5: es la mitad, no')
  ok(s[3] === true, '1,5 → 0: sí')
  ok(s[4] === false, 'la anterior sin recorrido: no')
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})()

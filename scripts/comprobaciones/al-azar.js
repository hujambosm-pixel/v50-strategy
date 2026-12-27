// scripts/comprobaciones/al-azar.js — condición «Al azar» (docs/builder.md §461). Las corre comunes.sh.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const { alAzar } = require(R + '/lib/condiciones/catalogo.js')
  const N = 20000, hace = (k) => Array.from({ length: N }, (_, i) => { const open = 100 + (i * k) % 37, close = open * (1 + ((i * 7 * k) % 41 - 20) / 1000); return { date: new Date(Date.UTC(1970, 0, 1 + i)).toISOString().slice(0, 10), open, close, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1 } })
  const A = hace(3), B = hace(5), s = (v, cada, sorteo) => alAzar.serie(v, { cada, sorteo }), n = (x) => x.filter(y => y === true).length
  const uno = s(A, 20, 1), dos = s(A, 20, 2)
  // De 20.000 velas, una de cada 20 son 1.000 (desviación típica 31: se admite ±4).
  ok(Math.abs(n(uno) - 1000) < 124 && Math.abs(n(dos) - 1000) < 124, `una de cada 20: ${n(uno)} y ${n(dos)} de 20.000`)
  ok(Math.abs(n(s(A, 2, 1)) - 10000) < 283, 'una de cada 2: la mitad')
  ok(JSON.stringify(s(A, 20, 1)) === JSON.stringify(uno), 'el mismo sorteo da lo mismo')
  // Dos sorteos distintos (o dos valores) coinciden lo que toca por casualidad: 20.000 ÷ 400 = 50.
  const juntos = (x, y) => x.filter((v, i) => v && y[i]).length
  ok(juntos(uno, dos) < 80, `dos sorteos coinciden ${juntos(uno, dos)} veces (lo normal, 50)`)
  ok(juntos(uno, s(B, 20, 1)) < 80, `dos valores coinciden ${juntos(uno, s(B, 20, 1))} veces (lo normal, 50)`)
  ok(JSON.stringify(s(A.slice(0, 5000), 20, 1)) === JSON.stringify(uno.slice(0, 5000)), 'no mira el futuro')
  ok(JSON.stringify(s(A.map(v => ({ ...v, open: v.open / 4, close: v.close / 4 })), 20, 1)) === JSON.stringify(uno), 'un split 4 a 1 no lo cambia')
  // Tras salir, no es ni más ni menos fácil que vuelva a salir a la vela siguiente.
  ok(uno.filter((v, i) => v && uno[i + 1]).length < 80, 'sin rachas')
  ok(alAzar.serie([{ date: '2024-01-02', close: null }], { cada: 2, sorteo: 1 })[0] === null, 'sin dato, sin dato')
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})()

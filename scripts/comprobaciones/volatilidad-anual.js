// scripts/comprobaciones/volatilidad-anual.js — §339: la condición «Volatilidad anualizada» (desviación estándar muestral de los
// retornos de las N últimas velas × √252, en %). Cuentas a mano con velas inventadas, ficha del catálogo y una regla de plan válida.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/condiciones/catalogo.js'), F = require(R + '/lib/builder/fichas.js'), N = require(R + '/lib/planes/normas.js')
  // ── 1 · A mano. Cierres 100 · 110 · 99 · 108,9 · 109,989 · 111,08889 → retornos +10 % · −10 % · +10 % · +1 % · +1 %.
  //   Con 2 velas: vela 2 [0,1; −0,1]: media 0, varianza (0,01 + 0,01) / 1 = 0,02, desviación 0,141421 × √252 (15,8745) = 224,50 %
  //   vela 3 [−0,1; 0,1]: 224,50 % · vela 4 [0,1; 0,01]: media 0,055, varianza 2 × 0,045² / 1 = 0,00405, desviación 0,063640 → 101,02 %
  //   vela 5 [0,01; 0,01]: 0 %. Las velas 0 y 1 no tienen 2 retornos: sin dato.
  const cs = [100, 110, 99, 108.9, 109.989, 111.08889]
  const velas = cs.map((c, i) => ({ date: `2024-01-${String(i + 1).padStart(2, '0')}`, open: c, high: c, low: c, close: c, volume: 1e6 }))
  const fila = (xs) => xs.map(x => x == null ? '·' : x ? 'S' : 'n').join('')
  const s = (umbral, lado) => fila(K.CONDICIONES_NIVEL.volatilidadAnual.serie(velas, { periodo: 2, umbral, lado }))
  ok(s(224, 'encima') === '··SSnn' && s(225, 'encima') === '··nnnn', `por encima de 224 % en las velas 2 y 3 (224,50 %), no de 225 % (${s(224, 'encima')} · ${s(225, 'encima')})`)
  ok(s(101, 'encima') === '··SSSn' && s(101.1, 'encima') === '··SSnn', `la vela 4 da 101,02 % (${s(101, 'encima')} · ${s(101.1, 'encima')})`)
  ok(s(30, 'debajo') === '··nnnS', `por debajo de 30 % solo la vela 5 (0 %) (${s(30, 'debajo')})`)
  // Un hueco en los cierres: sin dato mientras falte un retorno.
  const hueco = velas.map((v, i) => i === 3 ? { ...v, close: null } : v)
  ok(fila(K.CONDICIONES_NIVEL.volatilidadAnual.serie(hueco, { periodo: 2, umbral: 30, lado: 'debajo' })) === '··n···', 'con el cierre de la vela 3 que falta, sin dato en las velas 3 a 5 (lo necesitan); la vela 2, sí')
  // ── 2 · Catálogo: ficha en «Volatilidad», valida, frase.
  const k = K.CONDICIONES_NIVEL.volatilidadAnual
  ok(F.FICHAS.volatilidadAnual?.grupo === 'volatilidad', 'tiene su ficha en el grupo «Volatilidad»')
  ok(k.valida({ periodo: 20, umbral: 30, lado: 'debajo' }).length === 0 && k.valida({ periodo: 1, umbral: 30, lado: 'debajo' }).length > 0, 'valida: 20 velas sí, 1 no (hacen falta 2 retornos)')
  ok(k.frase({ periodo: 20, umbral: 30, lado: 'debajo' }) === 'la volatilidad anualizada de 20 velas está por debajo de un 30 %', `frase: «${k.frase({ periodo: 20, umbral: 30, lado: 'debajo' })}»`)
  // ── 3 · En una regla de plan (la del vídeo de Sergi): QQQ con volatilidad < 30 % → 100 % TQQQ; acaba con > 30 %.
  const fq = (lado) => ({ quien: 'QQQ', si: { c: 'volatilidadAnual', p: { periodo: 20, umbral: 30, lado } }, velas: 'diarias' })
  const regla = { arma: { conds: [{ filas: [fq('debajo')] }], veces: 'cada' }, hace: { tipo: 'pesos', pesos: [{ simbolo: 'TQQQ', peso: 1 }] }, acaba: { tipo: 'cond', cond: { filas: [fq('encima')], cuando: 'esta' }, a: 'partida' } }
  const e = N.validaNormas({ normas: [regla] })
  ok(e.length === 0, `la regla del vídeo es válida (${e.join(' · ') || 'sin errores'})`)
  console.log(fallos ? `volatilidad-anual: ${fallos} fallo(s)` : 'volatilidad-anual: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

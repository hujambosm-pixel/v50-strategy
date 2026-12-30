// scripts/comprobaciones/plan-fin-de-semana.js — un plan con un valor que opera en fin de semana (docs/builder.md §490). Lo corre comunes.sh.
// A mano: «CRIPTO» tiene vela los 7 días y vale 100 hasta el jueves 12/03/2020. Compra cuando el cierre cruza sobre su EMA 2, a la apertura
// siguiente; vende al cruzar por debajo, igual.
//   viernes 13/03 cierra a 104 → COMPRA el sábado 14 a 105 (el lunes 16 abre a 109 y cierra a 110)
//   viernes 20/03 cierra a 108 → VENDE el sábado 21 a 107 (el domingo se hunde a 90 y ahí se queda)
// En el plan, que va por sesiones: lunes 16/03, 10.000 / 105 × 110 = 10.476,19 €; al final, 10.000 / 105 × 107 = 10.190,48 €.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 1e-6
const dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
const media = (lado) => ({ c: 'cruza', de: { c: 'precioVsMedia', p: { lado, tipo: 'EMA', periodo: '$ema' } } })
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 20, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: media('encima') }, salidas: [{ si: media('debajo'), tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), Es = require(R + '/lib/planes/estrategia.js')
  const D0 = '2019-01-01', FIN = '2020-04-10', dias = []
  for (let f = D0; f <= FIN; f = dia(f, 1)) dias.push(f)
  const fechas = dias.filter(f => ![0, 6].includes(new Date(f + 'T00:00:00Z').getUTCDay()))
  const M = { '2020-03-13': [100, 104], '2020-03-14': [105, 106], '2020-03-15': [106, 108], '2020-03-16': [109, 110], '2020-03-17': [110, 112], '2020-03-18': [112, 114], '2020-03-19': [114, 116], '2020-03-20': [116, 108], '2020-03-21': [107, 107] }
  const velas = dias.map(date => { const [open, close] = M[date] || (date < '2020-03-13' ? [100, 100] : [90, 90]); return { date, open, close, high: Math.max(open, close), low: Math.min(open, close), volume: 1 } })
  const plano = fechas.map(date => ({ date, open: 100, close: 100 }))
  const datos = () => ({ fechas, qqq: plano, spy: plano, etf: fechas.map(() => null), velas: { CRIPTO: velas, A: velas.filter(v => fechas.includes(v.date)).map(v => ({ ...v, open: 100, high: 100, low: 100, close: 100 })) } })
  const e = (peso, id = 'e') => ({ id, tipo: 'estrategia', estrategia: { id: 'x', name: 'EMA2', definition: EMA, params: { ema: 2 } }, activo: 'CRIPTO', peso, ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1 })
  const base = { tipo: 'plan', calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null, periodo: { desde: '2020-03-02', hasta: FIN } }
  const cart = (piezas, normas = []) => ({ ...base, formato: 2, cartera: { piezas, aportaciones: 'ahora', normas } })
  const en = (r, f) => r.serie.find(x => x.date === f).patrimonio
  const r = P.ejecutaPlan(cart([e(1)]), datos()), o = r.estrategias.e.operaciones
  ok(o.length === 1 && o[0].entryDate === '2020-03-16' && o[0].entryPrice === 105 && o[0].exitDate === '2020-03-23' && o[0].exitPrice === 107, `compra del sábado a 105 y venta del sábado a 107, en la sesión siguiente a su precio (${JSON.stringify(o)})`)
  ok(cerca(en(r, '2020-03-13'), 10000) && cerca(en(r, '2020-03-16'), 10000 / 105 * 110), `lunes 16/03: 10.476,19 € (${en(r, '2020-03-16')})`)
  ok(cerca(r.patrimonio, 10000 / 105 * 107), `al final, 10.190,48 €: el hundimiento del domingo ya no le toca (${r.patrimonio})`)
  // Con reglas y otra pieza quieta: la mitad gana lo mismo → 5.000 / 105 × 107 + 5.000 = 10.095,24 €.
  const regla = [{ arma: { calendario: 'anio', veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } }]
  for (const n of [[], regla]) { const x = P.ejecutaPlan(cart([e(0.5), { id: 'A', tipo: 'activo', simbolo: 'A', peso: 0.5 }], n), datos()); ok(cerca(x.patrimonio, 5000 / 105 * 107 + 5000), `al 50 % ${n.length ? 'con' : 'sin'} reglas: 10.095,24 € (${x.patrimonio})`) }
  // Cinco estrategias iguales a partes iguales = una sola.
  const cinco = P.ejecutaPlan(cart([1, 2, 3, 4, 5].map(k => e(0.2, 'e' + k)), regla), datos())
  ok(cerca(cinco.patrimonio, 10000 / 105 * 107), `cinco estrategias iguales al 20 % dan lo mismo que una (${cinco.patrimonio})`)
  // La función sola.
  const F = ['2020-03-12', '2020-03-13', '2020-03-16'], t = (entryDate, exitDate) => ({ symbol: 'X', entryDate, exitDate, entryPx: 1, exitPx: 2 })
  const igual = [t(F[0], F[1])]
  ok(Es.enSesiones(igual, F) === igual, 'si todo cae en sesión, la misma lista')
  const s = Es.enSesiones([t(F[0], '2020-03-14'), t('2020-03-14', '2020-03-15'), t(F[2], '2020-03-21'), t('2020-03-21', null)], F)
  ok(s.length === 3 && s[0].exitDate === F[2] && s[0].realSalida === '2020-03-14' && s[1].entryDate === F[2] && s[1].exitDate === F[2] && s[2].exitDate === null, 'entra y sale en el mismo fin de semana: las dos el lunes; venta sin sesión después: abierta; compra sin sesión después: no ocurre')
  console.log(fallos ? `FALLOS: ${fallos}` : 'TODO BIEN'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

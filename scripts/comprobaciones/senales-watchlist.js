// scripts/comprobaciones/senales-watchlist.js — §367: «Señales de la Watchlist», el motor (lib/senales/watchlist.js). Cifras a mano.
// Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// VELAS INVENTADAS de ALFA (10 sesiones, del lunes 30/11 al viernes 11/12/2026), cierres:
//   10, 10, 10, 9, 8, 12, 13, 14, 11, 15
//   SMA 3 (desde la 3.ª): 10 · 9,67 · 9 · 9,67 · 11 · 13 · 12,67 · 13,33
//   «cierre sobre su SMA 3»: no, no, no, SÍ (12 > 9,67), SÍ (13 > 11), SÍ (14 > 13), no (11 < 12,67), SÍ (15 > 13,33)
//   → de estado (racha de 3): hoy se cumple y empezó hoy → hace 0. Con las 8 primeras velas: racha desde la 6.ª → hace 2.
//   «cruza por encima de su SMA 3»: la 6.ª (07/12) y la 10.ª (11/12) → de un momento: hace 0; con 9 velas, la 6.ª → hace 3.
//   «cierre bajo su SMA 3»: hoy no → sin punto.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const W = require(R + '/lib/senales/watchlist.js')
  const FECHAS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
  const CIERRES = [10, 10, 10, 9, 8, 12, 13, 14, 11, 15]
  const velas = (n = 10) => FECHAS.slice(0, n).map((date, i) => ({ date, open: CIERRES[i], high: CIERRES[i], low: CIERRES[i], close: CIERRES[i], volume: 1000 }))
  const sma3 = (lado) => ({ c: 'precioVsMedia', p: { lado, tipo: 'SMA', periodo: 3 } })
  const senal = (si, extra = {}) => ({ nombre: 'Prueba', color: '#00e5a0', velas: 'diarias', parpadea: 3, listas: null, avisar: false, fuente: { filas: [{ quien: 'valor', velas: 'diarias', si }] }, ...extra })
  const con = (n) => (s) => (s === 'ALFA' ? velas(n) : null)

  // 1) «Hace N velas» de una serie
  ok(W.haceDe([false, true, true, false, true, true]).hace === 1 && W.haceDe([false, true, true, false, true, true]).tipo === 'estado', 'de estado: racha de las 2 últimas → hace 1')
  ok(W.haceDe([false, true, true, true, false]) === null, 'de estado que hoy no se cumple: sin punto')
  ok(W.haceDe([true, false, false, true, false, false]).hace === 2 && W.haceDe([true, false, false, true, false, false]).tipo === 'momento', 'de un momento (nunca dos seguidas): la última fue hace 2')
  ok(W.haceDe([true, ...Array(25).fill(false)]) === null, `de un momento hace más de ${W.TOPE_MOMENTO} velas: sin punto`)
  ok(W.haceDe([null, false, false]) === null && W.haceDe([]) === null, 'nunca se cumple: sin punto')

  // 2) Con las velas inventadas
  const e = W.senalEnValor(senal(sma3('encima')), 'ALFA', con(10))
  ok(e?.hace === 0 && e.tipo === 'estado' && e.fecha === '2026-12-11', `cierre sobre su SMA 3, 10 velas: hace 0, de estado (${JSON.stringify(e)})`)
  const e8 = W.senalEnValor(senal(sma3('encima')), 'ALFA', con(8))
  ok(e8?.hace === 2 && e8.fecha === '2026-12-07', `… con 8 velas: empezó el 07/12, hace 2 (${JSON.stringify(e8)})`)
  const cz = W.senalEnValor(senal({ c: 'cruza', de: sma3('encima') }), 'ALFA', con(10))
  ok(cz?.hace === 0 && cz.tipo === 'momento', `cruza por encima de su SMA 3: hoy, de un momento (${JSON.stringify(cz)})`)
  const cz9 = W.senalEnValor(senal({ c: 'cruza', de: sma3('encima') }), 'ALFA', con(9))
  ok(cz9?.hace === 3 && cz9.fecha === '2026-12-07', `… con 9 velas: el 07/12, hace 3 (${JSON.stringify(cz9)})`)
  ok(W.senalEnValor(senal(sma3('debajo')), 'ALFA', con(10)) === null, 'cierre bajo su SMA 3: hoy no → sin punto')
  ok(W.senalEnValor(senal(sma3('encima')), 'BETA', con(10))?.error === 'sin velas', 'un valor sin velas lo dice')
  const conSpy = { ...senal(sma3('encima')), fuente: { filas: [{ quien: 'valor', velas: 'diarias', si: sma3('encima') }, { quien: 'SPY', velas: 'diarias', union: 'Y', si: sma3('encima') }] } }
  ok(W.simbolosSenal(conSpy).join() === 'SPY' && /SPY/.test(W.senalEnValor(conSpy, 'ALFA', con(10))?.error || ''), 'una fila de SPY pide sus velas; sin ellas, lo dice')
  ok(W.senalEnValor(conSpy, 'ALFA', s => (s === 'ALFA' || s === 'SPY' ? velas(10) : null))?.hace === 0, '… con las de SPY (iguales), y además: hace 0')

  // 3) Semanales: se cuenta en semanas (dos semanas: la del 30/11 y la del 07/12)
  ok(W.fechasConteo(velas(10), 'semanales').join() === '2026-12-04,2026-12-11', 'semanales: se cuenta en la última sesión de cada semana')

  // 4) Validación (y la puerta abierta a las velas pequeñas: las velas son texto)
  ok(!W.validaSenal(senal(sma3('encima'))).length, 'una señal del catálogo es válida')
  ok(W.validaSenal(senal(sma3('encima'), { velas: '1h' })).join(' ').includes('diarias o semanales'), 'velas de 1 h: todavía no (llegarán con las velas pequeñas)')
  ok(W.validaSenal(senal(sma3('encima'), { nombre: ' ' })).join(' ').includes('nombre'), 'sin nombre, no')
  ok(W.validaSenal({ ...senal(sma3('encima')), fuente: {} }).join(' ').includes('Falta qué da la señal'), 'sin fuente, no')
  ok(W.valeEnLista({ listas: null }, 7) && W.valeEnLista({ listas: ['7'] }, 7) && !W.valeEnLista({ listas: ['3'] }, 7), 'en qué listas vale: todas, o las elegidas')

  // 5) Lo de hoy: las 6 condiciones de la tabla «conditions» de Sergi (10/12)
  const HOY = [
    { name: 'MACD cruce alcista', type: 'macd_cross_up', params: { fast: 12, slow: 26, signal: 9 } },
    { name: 'RSI sale de sobreventa', type: 'rsi_cross_up', params: { level: 30, period: 14 } },
    { name: 'Cruce bajista EMA 10/11', type: 'ema_cross_down', params: { color: '#a78bfa', ma_fast: 10, ma_slow: 11 } },
    { name: 'Cruce alcista EMA 10/11', type: 'ema_cross_up', params: { color: '#00e5a0', ma_fast: 10, ma_slow: 11, blinkCandles: 3 } },
    { name: 'Precio sobre EMA 50', type: 'price_above_ma', params: { ma_period: 50 } },
    { name: 'Pérdida 10%', type: 'price_below_ma', params: { ma_type: 'MAX', ma_period: 52 } },
  ]
  const conv = HOY.map(W.senalDesdeCondicion)
  ok(conv.slice(0, 5).every(s => s && !W.validaSenal(s).length) && conv[5] === null, '5 de tus 6 condiciones pasan a señales válidas; «Pérdida 10%» (media «MAX») no tiene equivalente')
  ok(JSON.stringify(conv[3].fuente.filas[0].si) === JSON.stringify({ c: 'mediaVsMedia', p: { tipoRapida: 'EMA', periodoRapida: 10, tipoLenta: 'EMA', periodoLenta: 11, lado: 'encima' } }) && conv[3].color === '#00e5a0' && conv[3].parpadea === 3, '«Cruce alcista EMA 10/11» → EMA 10 encima de la EMA 11, su color y su parpadeo')
  ok(conv[1].fuente.filas[0].si.p.umbral === 30 && conv[1].fuente.filas[0].si.p.lado === 'encima' && conv[4].fuente.filas[0].si.p.tipo === 'EMA', 'RSI sale de sobreventa → RSI 14 sobre 30; «Precio sobre EMA 50» → EMA')

  // 6) La petición de /api/senales-watchlist
  const { erroresPeticion } = require(R + '/pages/api/senales-watchlist.js')
  ok(!erroresPeticion({ senales: [{ id: 'a', ...senal(sma3('encima')) }], simbolos: ['AAPL', '^GSPC'] }).length, 'petición correcta: sin errores')
  ok(erroresPeticion({ senales: [{ id: 'a', ...senal(sma3('encima')) }], simbolos: Array(11).fill('AAPL') }).join(' ').includes('de 1 a 10'), 'más de 10 símbolos por llamada, no')
  ok(erroresPeticion({ senales: [senal(sma3('encima'))], simbolos: ['AAPL'] }).join(' ').includes('no tiene id'), 'una señal sin id, no')
  ok(erroresPeticion({ senales: [{ id: 'a', ...senal(sma3('encima'), { velas: '1h' }) }], simbolos: ['AAPL'] }).join(' ').includes('diarias o semanales'), 'una señal no válida lo dice')

  // 7) §369 «🔔 Avisarme»: la alerta de la señal y qué valores avisan
  const Av = require(R + '/lib/senales/avisos.js'), M = require(R + '/lib/alertas/motor.js'), Pa = require(R + '/lib/alertas/pantalla.js')
  const sv = { id: 's9', nombre: 'Sobre su SMA 200', avisar: true, activa: true, listas: null }
  const p1 = Av.planAviso(sv, [])
  ok(p1.crear && p1.crear.ambito === 'lista' && p1.crear.ambito_id === '*' && p1.crear.tipo === 'condicion' && p1.crear.regla.senal === 's9' && p1.crear.simbolo === null && !M.validaAlerta(p1.crear).length, 'con «Avisarme», se crea una alerta válida de «todas tus listas» que nombra la señal')
  const ya = { id: 'a1', tipo: 'condicion', ambito: 'lista', ambito_id: '*', activa: true, regla: { senal: 's9', nombre: 'Sobre su SMA 200' } }
  ok(!Object.keys(Av.planAviso(sv, [ya])).length, 'si ya está igual, nada que hacer')
  const p2 = Av.planAviso({ ...sv, listas: ['7'], nombre: 'Otra' }, [ya])
  ok(p2.cambiar?.id === 'a1' && p2.cambiar.cambios.ambito_id === '7' && p2.cambiar.cambios.regla.nombre === 'Otra', 'cambiar la lista o el nombre de la señal cambia su alerta')
  ok(Av.planAviso({ ...sv, activa: false }, [ya]).cambiar?.cambios?.activa === false, 'apagar la señal apaga su alerta')
  ok(Av.planAviso({ id: 's9', avisar: false }, [ya, { ...ya, id: 'otra', regla: { senal: 's8' } }]).borrar?.join() === 'a1', 'sin «Avisarme» (o borrada), se quita solo su alerta')
  ok(M.validaAlerta({ ...p1.crear, regla: {} }).join(' ').includes('Falta la señal'), 'una alerta de lista con condición y sin señal, no')
  ok(Pa.resumenAlerta(ya) === 'Señal «Sobre su SMA 200»' && Pa.nombreGrupo(ya) === 'Todas tus listas' && /EMPIEZAN/.test(Pa.asiSeLee(ya)), 'en la pestaña «Alertas»: «Señal «…»», «Todas tus listas» y su «Así se lee»')
  const res = { ALFA: { hace: 0, fecha: '2026-12-10' }, BETA: { hace: 3, fecha: '2026-12-07' }, GAMA: null, DELTA: { error: 'x' }, EPSI: { hace: 0, fecha: '2026-12-10' }, ZETA: { hace: 0, fecha: '2026-12-09' } }
  ok(Av.nuevosDeSenal(res, '2026-12-10').join() === 'ALFA,EPSI', 'avisan solo los que empiezan hoy (ALFA, EPSI); ZETA tiene la vela de ayer')
  ok(Av.nuevosDeSenal(res, '2026-12-10', new Set(['ALFA|2026-12-10|senal'])).join() === 'EPSI', 'lo ya avisado ese día no se repite')
  ok(Av.fraseAvisoSenal('Sobre su SMA 200', 'tus listas', ['ALFA', 'EPSI']).titulo === 'Señal «Sobre su SMA 200» · empieza hoy en 2: ALFA, EPSI', 'el aviso: título con cuántos')

  // §399: la señal de una estrategia también con velas semanales (semanas cerradas; la fecha = la última sesión de la semana).
  {
    const def = { tipo: 'editor', formato: 1, motor: 1, nombre: 'prueba', parametros: { version: 1, lista: [] },
      entrada: { senal: { c: 'nuevoMaximo', p: { n: 2 } }, orden: { tipo: 'apertura' } },
      stops: [{ id: 'porcentaje1', tipo: 'porcentaje', motivo: 'stop', pct: 5 }], salidas: [{ tipo: 'tope', velas: 3, motivo: 'tiempo' }] }
    const dias = []; { let d = Date.UTC(2020, 0, 6); while (dias.length < 300 * 5 + 5) { const w = new Date(d).getUTCDay(); if (w >= 1 && w <= 5) dias.push(new Date(d).toISOString().slice(0, 10)); d += 864e5 } }
    const vv = dias.map((date, i) => ({ date, open: 100, high: i === dias.length - 1 ? 106 : 101, low: 99, close: i === dias.length - 1 ? 105 : 100, volume: 1000 }))
    const est = (velas) => ({ nombre: 'E', color: '#00e5a0', velas, parpadea: 3, listas: null, avisar: false, fuente: { estrategia: { definition: def, params: {} } } })
    ok(W.validaSenal(est('semanales')).length === 0, '§399: estrategia con velas semanales: válida')
    const rs = W.senalEnValor(est('semanales'), 'XYZ', () => vv), rd = W.senalEnValor(est('diarias'), 'XYZ', () => vv)
    ok(rs && rs.hace === 0 && rs.fecha === dias[dias.length - 1] && new Date(rs.fecha + 'T00:00:00Z').getUTCDay() === 5, `§399: semanales: hace 0 la semana que acaba hoy, viernes ${rs?.fecha}`)
    ok(rd && rd.hace === 0 && rd.fecha === dias[dias.length - 1], '§399: diarias: hace 0 hoy (como siempre)')
    const vm = vv.slice(0, -2)   // hasta el miércoles: la semana no ha cerrado → se mira la anterior, sin señal
    ok(W.senalEnValor(est('semanales'), 'XYZ', () => vm) === null, '§399: a media semana, semanales mira la semana anterior (sin señal)')
  }
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

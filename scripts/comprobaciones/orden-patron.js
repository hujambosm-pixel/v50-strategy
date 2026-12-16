// scripts/comprobaciones/orden-patron.js — §402: la orden «En la entrada del patrón» y el stop «En el stop del patrón»
// (lib/condiciones/patronOrden.js y lib/editor/interprete.js). 1) Con el ejemplo de libro de cada patrón de la galería: compra el día de
// la ruptura a max(apertura, nivel) con el stop del patrón (el pivote, al cierre del día del hueco) y la cuenta se hace aquí a mano con
// el detalle de la condición. 2) Las demás filas son filtros mirados al cierre de la víspera. 3) El stop del patrón con la compra a la
// apertura. 4) Validación. 5) Con precios reales: TGT 25/03/2026 y CRL 23/09/2026 (retroceso), VCEL 24/11/2026 (base): compra ese día y
// el screener («Da señal de compra con…») dice «hace 0 velas». Uso: node scripts/comprobaciones/orden-patron.js (termina en 0 si bien).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
const { urlSql, cabecerasSql } = require('../sqlDestino')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const casi = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-9

;(async () => {
  await C0.prepara(); C0.registra(R)
  const I = require(R + '/lib/editor/interprete.js'), D = require(R + '/lib/editor/definicion.js'), G = require(R + '/lib/screener/galeria.js')
  const P = require(R + '/lib/condiciones/patronOrden.js'), S = require(R + '/lib/screener/senales.js')
  const BA = require(R + '/lib/condiciones/baseAjustada.js'), ST = require(R + '/lib/condiciones/setups.js'), BD = require(R + '/lib/condiciones/bandera.js'), RT = require(R + '/lib/condiciones/retroceso.js')
  const def = (fila, orden, stops = [{ id: 'sp', tipo: 'patron', motivo: 'stop del patrón', historialAlEntrar: true }], extra) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'Prueba', stops,
    entrada: { senal: extra ? { c: 'Y', de: [extra, fila] } : fila, orden }, salidas: [{ tipo: 'tope', velas: 1, motivo: 'una vela' }], parametros: { lista: [], version: 1, restricciones: [] } })
  // Con «vende a la vela siguiente» cada operación dura un día: el día de la ruptura de cada ejemplo está libre para comprar.
  const DEF = { baseAjustada: BA.BASE_DEFECTO, tazaConAsa: ST.TAZA_DEFECTO, banderaAlcista: BD.BANDERA_DEFECTO, rompeRetroceso: RT.RETROCESO_DEFECTO, pivoteEpisodico: ST.PIVOTE_DEFECTO }
  const filaDe = (c, momento = 'rompe') => ({ c, p: c === 'pivoteEpisodico' ? { ...DEF[c] } : { momento, ...DEF[c] } })
  const stopIni = (t) => t?.stopHistory?.[0]?.stopPx ?? t?.stopPx   // el stop con el que entró (apuntado al entrar)
  const COND = { base: 'baseAjustada', taza: 'tazaConAsa', bandera: 'banderaAlcista', retroceso: 'rompeRetroceso', pivote: 'pivoteEpisodico' }

  // 1 · De libro
  for (const [p, c] of Object.entries(COND)) {
    const e = G.ejemploDe(p, 'si'), velas = e.velas.slice(0, e.dia + 3), k = e.dia, b = velas[k]
    const fila = filaDe(c)
    const r = I.interpreta(def(fila, { tipo: 'patron' }), velas, {})
    const ops = [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].filter(x => x.entryDate === b.date)
    // La cuenta a mano, con el detalle de la condición: entrada = max(apertura, nivel) y stop = suelo (o el stop de la señal / del día).
    let entrada, stop
    if (c === 'pivoteEpisodico') { const x = ST.detallePivote(velas, {}).salta[k]; entrada = b.close; stop = b.low; ok(!!x, `${p} · de libro: el pivote salta el ${b.date}`) }
    else if (c === 'rompeRetroceso') { const x = RT.detalleRetroceso(velas, {}).rompe[k]; entrada = Math.max(b.open, x.orden); stop = x.stop }
    else {
      const d = c === 'baseAjustada' ? BA.detalleBase(velas, {}) : c === 'tazaConAsa' ? ST.detalleTaza(velas, {}) : BD.detalleBandera(velas, {})
      const x = d.rompe[k]; entrada = Math.max(b.open, x.linea ?? x.techo); stop = x.suelo
    }
    ok(ops.length === 1 && casi(ops[0].entryPrice, entrada), `${p} · de libro: compra el ${b.date} a ${entrada?.toFixed(2)} (max(apertura ${b.open.toFixed(2)}, nivel)): ${ops[0]?.entryPrice?.toFixed(2)}`)
    ok(ops.length === 1 && casi(stopIni(ops[0]), stop), `${p} · de libro: stop en ${stop?.toFixed(2)} (el del patrón): ${stopIni(ops[0])?.toFixed(2)}`)
    // Con «a la apertura» compraría el día siguiente (lo de antes): la diferencia que arregla esta orden.
    const a = I.interpreta(def(fila, { tipo: 'apertura' }, []), velas, {})
    ok(c === 'pivoteEpisodico' || [...a.trades, ...(a.openPosition ? [a.openPosition] : [])].some(t => t.entryDate === velas[k + 1].date), `${p} · «a la apertura» compraría el ${velas[k + 1].date}`)
    // Todas las compras de la orden: un día de ruptura del patrón, a su entrada y con su stop.
    const nv = P.nivelesPatron(velas, c, DEF[c]), idx = new Map(velas.map((v, j) => [v.date, j]))
    ok([...r.trades, ...(r.openPosition ? [r.openPosition] : [])].every(t => { const j = idx.get(t.entryDate), x = nv.rompe[j]; return x && casi(t.entryPrice, x.entrada) && casi(stopIni(t), x.stop) }), `${p} · cada compra cae en un día de ruptura, a su entrada y con su stop`)
  }
  // El pivote no sale el mismo día (compra al cierre): su stop es el mínimo de ese día.
  { const e = G.ejemploDe('pivote', 'si'), velas = e.velas.slice(0, e.dia + 2)
    const r = I.interpreta(def(filaDe('pivoteEpisodico'), { tipo: 'patron' }), velas, {})
    ok(!r.trades.some(x => x.entryDate === velas[e.dia].date && x.exitDate === velas[e.dia].date), 'pivote · comprado al cierre, no se vende ese mismo día') }

  // 2 · Filtros al cierre de la víspera
  { const e = G.ejemploDe('base', 'si'), velas = e.velas.slice(0, e.dia + 2), dia = velas[e.dia].date, fila = filaDe('baseAjustada')
    const nunca = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 1, lado: 'debajo' } }   // cierre < SMA 1 (= el cierre): nunca
    const siempre = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 1000, lado: 'encima' } }   // SMA 1000 sin dato: «sin dato» → no
    const con = (x) => { const r = I.interpreta(def(fila, { tipo: 'patron' }, undefined, x), velas, {}); return [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].some(t => t.entryDate === dia) }
    ok(!con(nunca), 'base · con un filtro que no se cumple la víspera, no compra')
    ok(!con(siempre), 'base · con un filtro «sin dato», no compra')
    const sube = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 50, lado: 'encima' } }
    const sma50 = (t) => velas.slice(t - 49, t + 1).reduce((s, b) => s + b.close, 0) / 50
    ok(con(sube) === (velas[e.dia - 1].close > sma50(e.dia - 1)), `base · el filtro «cierre sobre SMA 50» se mira la víspera (${velas[e.dia - 1].close.toFixed(2)} frente a ${sma50(e.dia - 1).toFixed(2)})`)
    // La fila del patrón, aunque esté en «formada», no cambia nada con esta orden: manda la ruptura.
    const f = I.interpreta(def(filaDe('baseAjustada', 'formada'), { tipo: 'patron' }), velas, {})
    ok([...f.trades, ...(f.openPosition ? [f.openPosition] : [])].some(t => t.entryDate === dia), 'base · con la fila en «formada», la orden compra el mismo día de la ruptura') }

  // 3 · El stop del patrón con la compra a la apertura: el que se ve al cierre de la vela de la señal
  { const e = G.ejemploDe('base', 'si'), velas = e.velas.slice(0, e.dia + 3), k = e.dia
    const r = I.interpreta(def(filaDe('baseAjustada'), { tipo: 'apertura' }), velas, {})
    const t0 = [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].find(t => t.entryDate === velas[k + 1].date), suelo = BA.detalleBase(velas, {}).rompe[k].suelo
    ok(t0 && t0.entryDate === velas[k + 1].date && casi(stopIni(t0), suelo), `base · «a la apertura» + stop del patrón: compra el ${velas[k + 1].date} con stop en el suelo ${suelo.toFixed(2)} (${stopIni(t0)?.toFixed(2)})`)
    ok(P.nivelesPatron(velas, 'baseAjustada', {}).marca[k] === suelo, 'nivelesPatron: la marca del día de la ruptura es el suelo') }

  // 4 · Validación
  const fila = filaDe('baseAjustada'), otra = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 50, lado: 'encima' } }
  ok(D.validaDefinicion(def(fila, { tipo: 'patron' })).length === 0, 'válida: orden y stop del patrón con una base en la señal')
  ok(D.validaDefinicion(def(otra, { tipo: 'patron' }, [])).some(x => /^La orden «En la entrada del patrón» necesita un patrón en la señal/.test(x)), 'sin patrón en la señal, la orden lo dice')
  ok(D.validaDefinicion(def(otra, { tipo: 'apertura' })).some(x => /el stop del patrón necesita un patrón en la señal/.test(x)), 'sin patrón en la señal, el stop lo dice')
  { const d = def(fila, { tipo: 'patron' }); d.entrada.cancelar = otra; ok(D.validaDefinicion(d).some(x => /no se cancela/.test(x)), 'la orden del patrón no se cancela') }
  ok(/entrada del patrón/.test(D.fraseDefinicion(def(fila, { tipo: 'patron' }))) && /stop del patrón/.test(D.fraseDefinicion(def(fila, { tipo: 'patron' }))), 'la frase de la regla nombra la orden y el stop del patrón')
  ok(P.filaPatron({ c: 'Y', de: [otra, { c: 'NO', de: fila }] })?.c === 'baseAjustada' && P.filaPatron(otra) === null, 'filaPatron: encuentra la primera fila de patrón (o ninguna)')
  ok(JSON.stringify(P.quitaPatron({ c: 'Y', de: [otra, fila, fila] }, 'baseAjustada')) === JSON.stringify({ c: 'Y', de: [otra, { c: 'cierto' }, fila] }), 'quitaPatron: cambia solo la primera')

  // 6 · §403: las piezas de pantalla (lib/builder/tarjetas.js, lib/editor/piezas.js, lib/builder/entraSale.js)
  { const T = require(R + '/lib/builder/tarjetas.js'), PZ = require(R + '/lib/editor/piezas.js'), ES = require(R + '/lib/builder/entraSale.js')
    const base = def(fila, { tipo: 'apertura' }, [])
    const conOrden = T.ponModoOrden(base, 'patron')
    ok(conOrden.entrada.orden.tipo === 'patron' && T.leeOrden(conOrden).modo === 'patron' && T.leeOrden(conOrden).ok, '«Cómo compro» → «En la entrada del patrón»: la orden queda { tipo: patron } y se lee igual')
    ok(T.TIPOS_ORDEN.some(t => t.modo === 'patron') && T.TIPOS_STOP.some(t => t.tipo === 'patron'), 'las dos opciones están en los desplegables (y en sus «?»)')
    ok(T.faltaPatronOrden(conOrden) === null && /Falta el patrón/.test(T.faltaPatronOrden(T.ponModoOrden(def(otra, { tipo: 'apertura' }, []), 'patron'))), 'sin patrón en «Compro cuando…», aviso rojo en «Cómo compro»')
    const conStop = T.anadeStopDef(base, 'patron')
    ok(conStop.stops[0].tipo === 'patron' && conStop.stops[0].historialAlEntrar === true && T.stopEditable(conStop.stops[0]), 'añadir «En el stop del patrón»: stop sin números, editable en la casilla')
    ok(D.validaDefinicion({ ...conStop, salidas: [] }).length === 0, 'la estrategia con el stop del patrón es válida')
    const sinPat = T.anadeStopDef(def(otra, { tipo: 'apertura' }, []), 'patron')
    ok(/necesita un patrón/.test(Object.values(T.erroresProteccion(T.leeProteccion(sinPat), sinPat, {}).stops[0]).join()), 'sin patrón, el stop sale en rojo')
    ok(/entrada del patrón \(base ajustada\)/.test(T.fraseCompra(conOrden, {})) && T.fraseStopTarjeta(conStop.stops[0], {}) === 'un stop en el stop del patrón (fijo)', 'frases: «Compro en la entrada del patrón (base ajustada)…» y «un stop en el stop del patrón»')
    ok(ES.comoEntra(conOrden) === 'en la entrada del patrón', 'en una línea: «en la entrada del patrón»')
    ok(T.ponModoOrden(conOrden, 'apertura').entrada.orden.tipo === 'apertura', 'volver a «a la apertura» deja la orden como siempre') }

  // 5 · Reales
  const sql = async (q) => { const r = await fetch(urlSql(''), { method: 'POST', headers: cabecerasSql(''), body: JSON.stringify({ query: q }) }); if (!r.ok) throw new Error('base: ' + r.status); return r.json() }
  for (const [s, fecha, c] of [['TGT', '2026-03-25', 'rompeRetroceso'], ['CRL', '2026-09-23', 'rompeRetroceso'], ['VCEL', '2026-11-24', 'baseAjustada']]) {
    const v = await sql(`select fecha::text as date, open::float8 as open, high::float8 as high, low::float8 as low, close::float8 as close, volumen::float8 as volume from precios_diarios where simbolo = '${s}' and fecha >= '2022-01-01' and fecha <= '${fecha}' order by fecha`)
    const k = v.findIndex(b => b.date === fecha), x = P.nivelesPatron(v, c, DEF[c]).rompe[k]
    const r = I.interpreta(def(filaDe(c), { tipo: 'patron' }), v, {})
    const op = [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].find(t => t.entryDate === fecha)
    ok(!!x && !!op && casi(op.entryPrice, x.entrada) && casi(stopIni(op), x.stop), `${s} ${fecha}: compra ese día a ${x?.entrada?.toFixed(2)} con stop ${x?.stop?.toFixed(2)} (${op?.entryPrice?.toFixed(2)} / ${stopIni(op)?.toFixed(2)})`)
    const sen = S.senalDe({ def: def(filaDe(c), { tipo: 'patron' }), velas: v })
    ok(sen && sen.hace === 0, `${s}: el screener dice «hace 0 velas» el ${fecha} (${sen?.hace})`)
  }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

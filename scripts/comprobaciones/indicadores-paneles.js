// scripts/comprobaciones/indicadores-paneles.js — §486: todos los indicadores de la estrategia, cada uno en UN panel y con la misma cuenta que
// su condición (docs/builder.md §486).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const S = require(R + '/lib/builder/senales.js'), G = require(R + '/lib/indicadoresGrafico.js'), P = require(R + '/lib/graficoPaneles.js'), K = require(R + '/lib/condiciones/catalogo.js').CONDICIONES_NIVEL, Ga = require(R + '/lib/screener/galeria.js'), O = require(R + '/lib/condiciones/patronOrden.js')
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  let p = 100; const velas = Array.from({ length: 420 }, (_, k) => { p *= 1 + (rnd() - 0.48) * 0.04; return { date: new Date(Date.UTC(2020, 0, 1 + k)).toISOString().slice(0, 10), open: p, high: p * 1.01, low: p * 0.99, close: p, volume: Math.round(1e6 * (0.5 + rnd() * 2)) } })
  const def = (senal, venta = null) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'x', entrada: { orden: { tipo: 'apertura' }, senal }, stops: [], salidas: venta ? [{ id: 'v', tipo: 'condicion', cond: venta, orden: 'apertura', motivo: 'venta' }] : [], parametros: { version: 1, lista: [], restricciones: [] } })
  const roc = (umbral, lado) => ({ c: 'rocNivel', p: { n: 126, umbral, lado } })
  const d1 = def({ c: 'Y', de: [roc(30, 'encima'), { c: 'volumenAlto', p: { k: 1.5, n: 50 } }] }, roc(0, 'debajo'))
  const i1 = S.indicadoresDe(d1, {})
  ok(i1.osciladores.length === 2 && JSON.stringify(i1.osciladores[0].niveles) === JSON.stringify([{ valor: 30, uso: 'compra' }, { valor: 0, uso: 'venta' }]), 'el cambio en 126 velas de la compra y el de la venta: UN panel con sus dos niveles')
  const D = velas[200].date, r = S.calculaSenales({ def: d1, velas, desde: D })
  const vol = r.osciladores.find(o => o.tipo === 'volumen'), cond = K.volumenAlto.serie(velas, { k: 1.5, n: 50 }).slice(200)
  const m50 = velas.slice(150, 200).reduce((a, v) => a + v.volume, 0) / 50
  ok(Math.abs(vol.lineas[0].valores[0] - m50) < 1e-6 && Math.abs(vol.lineas[1].valores[0] - 1.5 * m50) < 1e-6, `el volumen: su media de las 50 velas ANTERIORES (${Math.round(m50)}) y el listón, 1,5 veces`)
  ok(cond.every((x, k) => x === (vol.barras[k] > vol.lineas[1].valores[k])) && cond.some(Boolean), 'pasar el listón dibujado = cumplir la condición, en todas las velas')
  const linea = (c, pp, g) => { const x = S.calculaSenales({ def: def({ c, p: pp }), velas, desde: D }); return g(x, K[c].serie(velas, pp).slice(200), velas.slice(200).map(v => v.close)) }
  ok(linea('volatilidadAnual', { periodo: 60, umbral: 18, lado: 'encima' }, (x, si) => x.osciladores.length === 1 && si.some(Boolean) && si.some(y => !y) && si.every((y, k) => y === (x.osciladores[0].lineas[0].valores[k] > 18))), 'volatilidad anualizada: su panel, y por encima del nivel = se cumple')
  ok(linea('distanciaMedia', { tipo: 'SMA', periodo: 20, pct: 3 }, (x, si, c) => { const [a, b] = x.canales; return x.canales.length === 2 && si.some(Boolean) && si.some(y => !y) && si.every((y, k) => y === (c[k] < a.valores[k] && c[k] > b.valores[k])) }), 'margen de la media: dentro de las dos líneas = se cumple')
  ok(linea('caidaDesdeMaximo', { ventana: 100, pct: 10 }, (x, si, c) => x.canales.length === 2 && x.canales.every(k => k.grupo === x.canales[0].grupo) && c.every((y, k) => y <= x.canales[0].valores[k] + 1e-9 && (y > x.canales[1].valores[k] || si[k]))), 'caída desde el máximo: el máximo y su límite; por debajo del límite siempre se cumple')
  ok(linea('cercaMaximo', { n: 50, pct: 5 }, (x, si, c) => { const l = x.canales.find(k => k.tipo === 'limiteMaximo'); return si.some(Boolean) && si.every((y, k) => y === (c[k] > l.valores[k])) }), 'cerca del máximo: por encima de su límite = se cumple')
  ok(linea('enMaximoHistorico', { margen: 0 }, (x, si, c) => x.canales.length === 1 && si.every((y, k) => y === (c[k] >= x.canales[0].valores[k] - 1e-9))), 'máximo histórico: tocar su línea = se cumple')
  ok(linea('cambioPrecio', { n: 5, lado: 'encima' }, (x, si) => x.osciladores[0].nivel === 0 && si.every((y, k) => y === (x.osciladores[0].lineas[0].valores[k] > 0))), 'cierre frente al de hace 5 velas: su cambio en % sobre el 0')
  const g = G.completaGrafico(null, d1, velas, {}, 200, 220), plan = P.planDeclarado(velas.slice(200), g), pv = plan.paneles.find(x => /volumen/.test(x.id))
  ok(plan.paneles.length === 2 && plan.paneles[0].niveles.length === 2 && pv.series.length === 3 && pv.series[0].puntos.every((x, k) => (x.color === G.COLORES_OSC.volumenSi) === cond[k]), 'los demás gráficos: los mismos dos paneles, con las barras que cumplen en amarillo')
  for (const [setup, c] of [['base', 'baseAjustada'], ['taza', 'tazaConAsa'], ['bandera', 'banderaAlcista'], ['retroceso', 'rompeRetroceso'], ['triangulo', 'trianguloAlcista'], ['estructura', 'cambioEstructura'], ['plana', 'basePlanaLarga'], ['vcp', 'vcp'], ['pivote', 'pivoteEpisodico']]) {
    const e = Ga.ejemploDe(setup, 'si'), pp = Object.fromEntries(K[c].parametros.map(q => [q.clave, q.defecto])), x = S.calculaSenales({ def: def({ c, p: pp }), velas: e.velas, desde: e.velas[0].date }), cs = x.canales.filter(k => k.tipo === 'patron'), en = O.nivelesPatron(e.velas, c, pp).rompe[e.dia]
    const verde = cs.find(k => k.nombre === 'su entrada'), rojo = cs.find(k => k.nombre === 'su stop'), hay = e.dia < e.velas.length - 1
    ok(!hay || (en && verde?.tramos.some(t => t[0][0] === e.dia && t[0][1] === en.entrada) && rojo?.tramos.some(t => t[0][0] === e.dia && t[0][1] === en.stop) && (setup === 'pivote' || cs.some(k => k.nombre !== 'su entrada' && k.nombre !== 'su stop'))), `patrón ${setup}: su figura, su entrada y su stop en su día${hay ? '' : ' (el ejemplo acaba el día que rompe)'}`)
    if (pp.momento) { const f = S.calculaSenales({ def: def({ c, p: { ...pp, momento: 'formada' } }), velas: e.velas, desde: e.velas[0].date }); ok(f.canales.some(k => k.tipo === 'patron'), `patrón ${setup}, «formada»: también se dibuja`) }
  }
  console.log(fallos ? `indicadores-paneles: ${fallos} FALLOS` : 'indicadores-paneles: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })

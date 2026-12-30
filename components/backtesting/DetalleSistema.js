// components/backtesting/DetalleSistema.js — el detalle de una combinación de estrategia y lista (docs/builder.md §451): qué hacer con el SISTEMA entero y por qué,
// en cuatro preguntas: ¿ayuda la lista a esta estrategia? (§488), ¿y comprar la lista entera?, ¿aporta la estrategia?, ¿aporta el filtro de mercado? Lo enseñan «Validar» y «Mejores combinaciones».
//   f: la fila. filas: { clave: fila } (de ahí salen las referencias). lista: de listasParaBuscar (null si ya no existe). antigua: texto o null.
//   onUsarLista(estrategiaId, listaId): abre un plan nuevo que compra esa lista y la mantiene (§452), con tu estrategia «Buy&Hold» (estrategias).
//   onGuarda(fila): promesa; guarda la fila con su `filtro`. vistas, base, apiFetch, universos: para calcular el filtro (lib/calculaCombinaciones.js).
import { SIN_TUS_LISTAS } from '../../lib/builder/vistaPlan'
import { useState, useRef, useEffect } from 'react'
import { DESDE, HASTA, PERIODOS, LISTON_AZAR, RESULTADOS, TODO, juicioDe, intervaloDe } from '../../lib/buscador'
import { esCompraYMantiene } from '../../lib/operacionesPorFiltro'
import { calculaFiltro } from '../../lib/calculaCombinaciones'
import Ayuda from '../BuilderAyuda'
import { nu, dia, Etiqueta, TITULO_CAGR, TITULO_CAIDA } from './Buscador'

const G = '#a8bfd4', BORDE = 'var(--border)', T = 'var(--text)', AZ = '#00d4ff', VE = '#2fd08d', RO = '#ff6078', AM = '#ffcf5c', LISTA = '#58a6ff', GRIS = '#7a8194', FILTRO = '#c792ea'
const boton = { fontFamily: 'inherit', fontSize: 13, padding: '6px 12px', borderRadius: 6, border: `1px solid ${BORDE}`, background: 'var(--bg3)', color: T, cursor: 'pointer' }
const MARCA = { 2: ['✓ Sí', VE], 1: ['~ No está claro', AM], 0: ['✕ No', RO] }

function Grafico({ f }) {
  const W = 640, H = 240, X0 = 40, series = [[f.qqq?.c, '#ff9f43', 'QQQ'], [f.sp.c, '#9db1c8', 'S&P 500'], [f.c, AZ, 'Esta combinación']].filter(s => s[0]?.length)
  const vs = series.flatMap(s => s[0].map(p => p[1])).filter(v => v > 0), mn = Math.min(...vs), mx = Math.max(...vs), t0 = Date.parse(DESDE), t1 = Date.parse(HASTA)
  const lx = (d) => X0 + (Date.parse(d) - t0) / (t1 - t0) * (W - X0 - 8), ly = (v) => H - 24 - (Math.log(v) - Math.log(mn)) / ((Math.log(mx) - Math.log(mn)) || 1) * (H - 36)
  return <div>
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Evolución frente al S&P 500 y al QQQ">
      {[0.5, 1, 2, 3, 5, 10, 20, 50].filter(v => v >= mn && v <= mx).map(v => <g key={v}><line x1={X0} x2={W - 8} y1={ly(v)} y2={ly(v)} stroke="#24344a"/><text x={X0 - 6} y={ly(v) + 4} textAnchor="end" fontSize="12" fill="#a8bfd4">×{nu(v, v < 1 ? 1 : 0)}</text></g>)}
      {[2016, 2018, 2020, 2022, 2024].map(y => <text key={y} x={lx(`${y}-01-01`)} y={H - 5} fontSize="12" fill="#a8bfd4">{y}</text>)}
      {series.map(([c, col], k) => <polyline key={col} fill="none" stroke={col} strokeWidth={k === series.length - 1 ? 2.5 : 1.5} points={c.map(p => `${lx(p[0]).toFixed(1)},${ly(Math.max(p[1], mn)).toFixed(1)}`).join(' ')}/>)}
    </svg>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: G }}>{[...series].reverse().map(([, col, n]) => <span key={n}><i style={{ display: 'inline-block', width: 18, height: 3, background: col, verticalAlign: 'middle', marginRight: 5 }}/>{n}</span>)}<span title="×2 = el dinero del principio, doblado">Veces tu dinero</span></div>
  </div>
}


const REJA = { display: 'grid', gridTemplateColumns: 'minmax(92px,150px) minmax(30px,1fr) 58px 58px', gap: 8, alignItems: 'center' }
// barras: [[nombre, CAGR, peor caída (o null), color]]. m: el CAGR más alto de TODO el panel: su barra ocupa el ancho entero.
function Barras({ barras, m }) {
  return <div style={{ marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
    <div data-cabecera-cifras style={{ ...REJA, color: G, fontSize: 11.5 }}><span/><span/><span title={TITULO_CAGR} style={{ textAlign: 'right' }}>CAGR</span><span title={TITULO_CAIDA} style={{ textAlign: 'right' }}>Peor caída</span></div>
    {barras.map(([n, v, d, c]) => <div key={n} data-barra={n} style={{ ...REJA, padding: '2px 0' }}><span>{n}</span>
      <i style={{ display: 'block', height: 11, borderRadius: 3, background: c, width: `${Math.max(1, Math.max(0, v) / m * 100)}%` }}/><span style={{ textAlign: 'right', fontWeight: 600 }}>{nu(v)} %</span><span style={{ textAlign: 'right', color: G }}>{d == null ? '—' : `−${nu(d, 0)} %`}</span></div>)}
  </div>
}
function Pregunta({ n, titulo, k, children, data, ayuda = null }) {
  const [t, c] = MARCA[k] || ['Sin calcular', '#6b7a90']
  return <div data-pregunta={data} data-respuesta={k ?? ''} style={{ border: `1px solid ${BORDE}`, borderLeft: `4px solid ${c}`, borderRadius: 8, padding: '9px 12px', margin: '0 0 10px' }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 3 }}><b style={{ fontSize: 14 }}>{n}. {titulo}</b>{ayuda && <Ayuda texto={ayuda} etiqueta={titulo}/>}<span style={{ borderRadius: 10, padding: '0 9px', fontSize: 12, border: `1px solid ${c}88`, color: c }}>{t}</span></div>{children}</div>
}
const TODAS = `«Todas las empresas» son las que tiene la app de la bolsa de Estados Unidos: las que en cada fecha estaban en el S&P 500 o en el Nasdaq-100. Entre 2016 y 2025 son 613, sin contar las de tus listas. Faltan las que han desaparecido de la bolsa, porque no hay precios de ellas.`
const AYUDA_AYUDA = `Compara tu estrategia consigo misma: comprando solo valores de esta lista, y comprando valores de todas las empresas. Las reglas, las posiciones y las comisiones son las mismas; solo cambia dónde puede comprar.

${TODAS}

SÍ: con la lista gana más en 2016–2020 y también en 2021–2025.
NO: gana menos en los dos.
NO ESTÁ CLARO: en uno gana más y en el otro, no.

Ejemplo: con la lista, un 18 % y un 20 % al año; con todas las empresas, un 13 % y un 11 %. Gana más en los dos: la lista ayuda.`
const AYUDA_LISTA = `Sin estrategia: el primer día se compra la lista entera, a partes iguales, y se mantiene. Si la lista cambia, se vende lo que sale y se compra lo que entra.

Se compara con hacer lo mismo con todas las empresas (el Nasdaq-100 y el S&P 500, solo con el índice S&P 500).

${TODAS}

SÍ: gana a las dos cosas, a todas las empresas y al S&P 500, en 2016–2020 y en 2021–2025.

Ejemplo: la lista da un 15 % al año; todas las empresas, un 12 %; el S&P 500, un 13 %. La lista suma 3 puntos sobre comprar sin elegir.`
// §453: una sola empresa pesa mucho en «mantener la lista»: la cifra depende de ella.
const PesaMucho = ({ x }) => x?.mayor?.peso >= 25 ? <div data-pesa-mucho={x.mayor.s} style={{ color: AM, marginTop: 6 }}>⚠ Al final, {x.mayor.s} era el {nu(x.mayor.peso, 0)} % del dinero de «Mantener la lista». Sin ella, habría dado un {nu(x.mayor.sin)} % al año.</div> : null
const porPeriodos = (a, b) => `${PERIODOS[0]}: ${nu(a.r[0])} % frente a ${nu(b.r[0])} %. ${PERIODOS[1]}: ${nu(a.r[1])} % frente a ${nu(b.r[1])} %.`

export function DetalleSistema({ f, filas = {}, estrategia, lista = null, antigua = null, onAbrir = null, vistas = [], base = null, apiFetch, universos = null, ocupado = false, onGuarda = null, onMarcha = null, onUsarLista = null, estrategias = [], onCalculaTodas = null }) {
  const J = juicioDe(f, filas), R = RESULTADOS[J.clave], man = J.clave === 'ref', bh = man ? null : J.refLista, todo = J.refTodo, mia = J.refTodas, x = f.filtro, az = f.azar, limpia = f.tipo === 'limpia'
  const [calc, setCalc] = useState(false), [fallo, setFallo] = useState(null), vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  const esTodo = f.listaId === TODO.id, sinPasado = lista?.sinPasado
  const m = Math.max(1, ...[f, bh, todo, mia, f.sp, x, man ? null : az && { r: az.mediana }].filter(Boolean).map(y => y.r[2] ?? 0))
  const suya = !!estrategia?.definition?.filtroMercado, puede = !man && !suya && !antigua && lista && base && onGuarda && f.ajustes
  const filtra = async () => {
    setCalc(true); setFallo(null); onMarcha?.(true)
    try { const filtro = await calculaFiltro({ fila: f, estrategia, lista, vistas, base, apiFetch, universos: universos?.current || {} }); const { enHoy, ...fila } = f; await onGuarda({ ...fila, filtro }) } catch (e) { if (vivo.current) setFallo(e.message) }
    onMarcha?.(false); if (vivo.current) setCalc(false)
  }
  const mantener = (man || J.clave === 'mant') && !esTodo && onUsarLista ? estrategias.find(e => esCompraYMantiene(e.definition)) || null : undefined   // undefined: no toca el botón
  const cuesta = x ? f.r[2] - x.r[2] : 0, evita = x ? f.d[2] - x.d[2] : 0
  return <div data-detalle-buscador style={{ fontSize: 13, lineHeight: 1.45 }}>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 2 }}><b style={{ fontSize: 15 }}>{f.estrategia}</b>{man && <Etiqueta r="ref"/>}</div>
    <div style={{ color: G, marginBottom: 8 }}>{f.lista} · {f.valores} valores · {man ? 'toda la lista, a partes iguales' : <>{f.ajustes.posiciones} posiciones · {estrategia && intervaloDe(estrategia) === 'semanal' ? 'velas semanales' : 'velas diarias'}</>} · calculada el {dia(f.cuando)}</div>
    {antigua && <div style={{ color: AM, marginBottom: 8 }}>⚠ {antigua}</div>}
    {lista?.sinListas && <div data-sin-listas style={{ color: G, marginBottom: 8 }}>{SIN_TUS_LISTAS}</div>}
    {sinPasado && <div data-sin-pasado style={{ color: AM, marginBottom: 8 }}>⚠ Ojo: {sinPasado}.</div>}
    {!man && <div data-conclusion={J.clave} style={{ border: `1px solid ${R.color}`, background: `${R.color}18`, borderRadius: 9, padding: '10px 14px', margin: '0 0 10px' }}><b style={{ fontSize: 17, display: 'block', color: R.color }}>{R.nombre}</b>
      {J.clave === 'duda' ? (J.estrategia === 1 ? 'Gana más que mantener la lista, pero falla en alguno de los dos periodos o frente a comprar al azar. No la des por buena.' : 'La estrategia no mejora a mantener la lista, y la lista solo destaca en el conjunto de los 10 años, no en los dos periodos.') : J.porLista ? 'Sin esta lista, la estrategia gana al S&P 500; con ella, no. Aún no está demostrado que sea mérito suyo: pruébala en otras.' : R.frase}{J.filtro === 2 && J.clave !== 'desc' ? ' Si la usas, con el filtro de mercado cae menos.' : ''}</div>}
    {mantener !== undefined && (f.tipo === 'hoy' ? null : mantener ? <button type="button" data-usar-lista title="Abre un plan nuevo que compra toda la lista y sigue sus cambios. No se guarda hasta que tú lo digas." onClick={() => onUsarLista(mantener.id, f.listaId)} style={{ ...boton, borderColor: LISTA, color: LISTA, fontWeight: 600, margin: '0 8px 10px 0' }}>Mantener esta lista en un plan ›</button>
      : <div style={{ color: G, marginBottom: 10 }}>Para usar esta lista en un plan te hace falta una estrategia «Buy&Hold» (compra «Siempre», sin ventas).</div>)}
    {onAbrir && !man && <button type="button" data-abrir-comparar title="Pone en «Comparar» los ajustes de esta combinación. Allí tienes un botón para volver a los tuyos." disabled={!estrategia} onClick={() => onAbrir(f)} style={{ ...boton, borderColor: AZ, color: AZ, fontWeight: 600, marginBottom: 10 }}>Abrir en «Comparar» ›</button>}

    {!J.sinComparar && <Pregunta n={1} titulo="¿Ayuda la lista a esta estrategia?" k={J.ayuda} data="ayuda" ayuda={AYUDA_AYUDA}>
      <div style={{ color: G }}>{mia ? <>La misma estrategia, comprando solo en esta lista o en todas las empresas. {porPeriodos(f, mia)}</> : 'Falta calcular la misma estrategia con todas las empresas.'}</div>
      <Barras m={m} barras={[['Con esta lista', f.r[2], f.d[2], AM], ...(mia ? [['Con todas las empresas', mia.r[2], mia.d[2], GRIS]] : []), ['S&P 500', f.sp.r[2], f.sp.d[2], GRIS]]}/>
      {!mia && onCalculaTodas && lista && !antigua && <button type="button" data-calcular-todas disabled={ocupado} title="Tarda cerca de un minuto. Se hace una vez y vale para todas las listas de esta estrategia." onClick={onCalculaTodas} style={{ ...boton, marginTop: 7, opacity: ocupado ? 0.6 : 1 }}>{ocupado ? 'Calculando…' : '▶ Calcular con todas las empresas'}</button>}</Pregunta>}
    {!esTodo && <Pregunta n={J.sinComparar ? 1 : 2} titulo={man ? '¿Aporta la lista?' : '¿Y comprar la lista entera y mantenerla?'} k={J.lista} data="lista" ayuda={AYUDA_LISTA}>
      <div style={{ color: G }}>{f.tipo === 'hoy' ? 'Está hecha hoy, sabiendo ya qué valores subieron: no se puede saber.' : limpia ? 'Mantener la lista frente a mantener el S&P 500.' : 'Comprar la lista y mantenerla, frente a comprar todas las empresas y mantenerlas.'}
        {J.lista != null && <> {porPeriodos(J.refLista, limpia ? f.sp : todo)}</>}{f.tipo !== 'hoy' && !J.refLista && ' Falta calcular lo que da mantener la lista.'}{f.tipo === 'casi' && !todo && ' Falta calcular lo que da comprar todas las empresas.'}</div>
      <Barras m={m} barras={[...(J.refLista ? [['Mantener la lista', J.refLista.r[2], J.refLista.d[2], LISTA]] : []), ...(todo && f.tipo !== 'hoy' ? [['Todas las empresas', todo.r[2], todo.d[2], GRIS]] : []), ['S&P 500', f.sp.r[2], f.sp.d[2], GRIS]]}/>{!man && <PesaMucho x={J.refLista}/>}</Pregunta>}
    {man ? <>
      {f.mayor && <div data-mayor style={{ borderLeft: `3px solid ${f.mayor.sin > f.sp.r[2] ? VE : RO}`, padding: '1px 0 1px 11px', margin: '0 0 11px' }}><b>{f.mayor.peso >= 25 && <span style={{ color: AM }}>⚠ </span>}¿Gana al S&P 500 también sin {f.mayor.s}? {f.mayor.sin > f.sp.r[2] ? 'Sí' : 'No'}</b><div style={{ color: G }}>{f.mayor.s} es el valor que más pesa: el {nu(f.mayor.peso, 0)} % del dinero del final. Sin él, la lista habría dado un {nu(f.mayor.sin)} % al año (el S&P 500, {nu(f.sp.r[2])} %).</div></div>}
      <div style={{ color: G, marginBottom: 10 }}>El primer día se compran todos los valores a partes iguales y se mantienen. {f.tipo === 'hoy' ? '' : 'Si la lista cambia, se vende lo que sale y se compra lo que entra.'}</div></> : <>
      <Pregunta n={J.sinComparar ? 2 : 3} titulo="¿Aporta la estrategia?" k={J.estrategia} data="estrategia">
        <div style={{ color: G }}>Frente a mantener esa misma lista y frente a comprar en ella al azar. {bh ? porPeriodos(f, bh) : 'Falta calcular lo que da mantener la lista.'} {az ? `Gana al ${nu(az.pct[0], 0)} % y al ${nu(az.pct[1], 0)} % de ${az.n} copias al azar en cada periodo; hace falta el ${LISTON_AZAR} % en los dos.` : f.tipo === 'hoy' ? 'Con una lista hecha hoy, el azar no se calcula.' : 'El azar no se calcula, porque no gana al S&P 500.'}</div>
        <Barras m={m} barras={[['Tu estrategia', f.r[2], f.d[2], AM], ...(bh ? [['Mantener la lista', bh.r[2], bh.d[2], LISTA]] : []), ...(az ? [['Al azar, lo típico', az.mediana[2], null, GRIS]] : [])]}/></Pregunta>
      <Pregunta n={J.sinComparar ? 3 : 4} titulo="¿Aporta el filtro de mercado?" k={J.filtro} data="filtro">
        <div style={{ color: G }}>{suya ? 'Tu estrategia ya lleva su propio filtro de mercado.' : <>No comprar cuando el S&P 500 está por debajo de su media de 200 sesiones. {x && (J.filtro === 2 ? (cuesta > 0 ? `Cae menos y solo te cuesta ${nu(cuesta)} puntos al año.` : evita >= 1 ? 'Gana lo mismo o más, y cae menos.' : 'Gana más, con una caída parecida.') : evita >= 1 ? (cuesta > 1 ? `Cae menos, pero te cuesta ${nu(cuesta)} puntos al año: sale caro.` : 'Cae menos, pero la mejora es muy pequeña.') : 'No evita la caída.')}</>}</div>
        {x && <Barras m={m} barras={[['Sin filtro', f.r[2], f.d[2], AM], ['Con filtro', x.r[2], x.d[2], FILTRO]]}/>}
        {!x && puede && <button type="button" data-calcular-filtro disabled={calc || ocupado} onClick={filtra} style={{ ...boton, marginTop: 7, opacity: calc || ocupado ? 0.6 : 1 }}>{calc ? 'Calculando…' : '▶ Calcular con el filtro'}</button>}
        {fallo && <div role="status" data-fallo-filtro style={{ color: AM, marginTop: 6 }}>⚠ No se ha podido calcular: {fallo}.</div>}</Pregunta></>}
    <div data-nota-barras style={{ color: G, fontSize: 12, margin: '0 0 12px' }}>La barra más larga es el CAGR más alto de este panel; las demás van en proporción.{f.tipo === 'casi' ? ' La lista solo incluye empresas que siguen existiendo hoy; por eso se compara con todas las empresas de la app, que tienen esa misma ventaja.' : f.sinPrecios ? ` Faltan los precios de ${f.sinPrecios} empresas del Nasdaq-100, casi todas desaparecidas.` : ''}</div>
    <Grafico f={f}/>
    <div style={{ color: G, marginTop: 10 }}>{f.ops.toLocaleString('es-ES')} {man ? 'compras' : 'operaciones'}, con el {nu(f.invertido, 0)} % del dinero invertido de media.{f.orden ? ` Si cambia el orden de compra, entre ${nu(f.orden[0])} % y ${nu(f.orden[1])} % al año.` : ''}{f.qqq ? ` El QQQ, ${nu(f.qqq.r[2])} % al año.` : ''}</div>
  </div>
}

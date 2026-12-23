// components/backtesting/Buscador.js — la pestaña «Mejores combinaciones» del Backtesting (docs/builder.md §424 y §426): pasa varias estrategias por varias listas y dice
// cuáles ganan al S&P 500 y si parece mérito o suerte. Cada combinación se pide a /api/multibacktest con el MISMO cuerpo que «Comparar» (más el
// campo `buscador`), una detrás de otra. Lo calculado se guarda en la base
// (lib/combinaciones.js); en el navegador, solo lo marcado arriba. No toca nada del resto de la app.
import { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import Ayuda from '../BuilderAyuda'
import { DesplegableBuscador, PastillaVelas } from '../BarraGrafico'
import { Papelera } from '../VentanaPregunta'
import { leerCombinaciones, guardarCombinaciones, encenderCombinacion, borrarCombinacion } from '../../lib/combinaciones'
import { sinTildes } from '../../lib/builder/buscar'
import { cargaUniversoBt, estadoUniversoBt } from '../../lib/universoBacktesting'
import { DESDE, HASTA, PERIODOS, COPIAS, ORDENES, LISTON_AZAR, RESULTADOS, resultadoDe, ordenaFilas, listasParaBuscar, esDeTarjetas, cuerpoDe, intervaloDe, huellaDe, mismosAjustes, claveDe, leeBuscador, guardaBuscador } from '../../lib/buscador'

const LETRA = "system-ui,-apple-system,'Segoe UI',sans-serif"
const T = 'var(--text)', G = '#a8bfd4', BORDE = 'var(--border)', F = 'var(--bg2)', AZ = '#00d4ff', VE = '#2fd08d', RO = '#ff6078', AM = '#ffcf5c'
const boton = { fontFamily: LETRA, fontSize: 13, padding: '6px 12px', borderRadius: 6, border: `1px solid ${BORDE}`, background: 'var(--bg3)', color: T, cursor: 'pointer' }
const nu = (x, d = 1) => x == null ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−')
const sg = (x) => x == null ? '—' : (x > 0 ? '+' : '') + nu(x)
const color = (x) => x > 0 ? VE : RO

const AYUDA = `Prueba cada estrategia en cada lista como una sola cartera, de 2016 a 2025, y la compara con comprar y mantener el S&P 500.
Todas las posiciones comparten el dinero. Si un día no caben todas las señales, entran los valores que más han subido en los últimos 6 meses.
No cuenta impuestos, dividendos ni filtros de mercado añadidos.

DEMOSTRADA: gana al S&P 500 en 2016–2020 y en 2021–2025, gana al ${LISTON_AZAR} % de las copias al azar en los dos periodos, y la lista es limpia.
PROMETEDORA: gana al S&P 500 en los 10 años, pero falla en algo de lo anterior.
NO GANA AL ÍNDICE: en los 10 años gana lo mismo o menos.
NO CUENTA COMO PRUEBA: la lista la hiciste hoy, sabiendo ya qué valores habían subido.

Copias al azar: carteras inventadas que compran en días al azar, tan a menudo como tu estrategia, y venden con tus mismas reglas. Ejemplo: si tu estrategia da un 16 % al año y 164 de ${COPIAS} copias dan menos, gana al 82 %: no llega al ${LISTON_AZAR} %.

FRENTE AL AZAR: lo que gana de más, en puntos al año, que la copia típica. Si sale en rojo, la estrategia resta: lo bueno es la lista.

Los resultados son una foto del día en que los calculas y se quedan guardados. Si cambias una estrategia, una vista o tu lista, la fila lo avisa con ⚠: pulsa «Calcular» y se rehace solo lo que ha cambiado.`

const SIN_VISTAS = []
// Las dos pestañas del Backtesting, iguales en las dos.
export function PestanasBacktesting({ vista, onVista }) {
  return <div role="tablist" data-pestanas-backtesting style={{ display: 'flex', gap: 4, padding: '8px 10px 0', background: F, borderBottom: `1px solid ${BORDE}`, flexShrink: 0 }}>
    {[['buscar', '🏆 Mejores combinaciones', 'Todas las estrategias en varias listas: cuáles ganan al S&P 500'], ['comparar', '📊 Comparar', 'Una selección de valores y estrategias, con sus gráficos y operaciones']].map(([v, n, t]) =>
      <button key={v} type="button" role="tab" aria-selected={vista === v} data-pestana={v} title={t} onClick={() => onVista(v)}
        style={{ fontFamily: LETRA, fontSize: 13, fontWeight: 600, padding: '6px 12px', cursor: 'pointer', borderRadius: '6px 6px 0 0', border: `1px solid ${vista === v ? AZ : 'transparent'}`, borderBottom: 'none',
          background: vista === v ? 'rgba(0,212,255,0.14)' : 'transparent', color: vista === v ? T : G }}>{n}</button>)}
  </div>
}

// Un botón que abre una lista con buscador y casillas (varias a la vez), agrupada.
export function ElegirVarios({ nombre, opciones, marcadas, onCambia, data }) {
  const [pos, setPos] = useState(null), [q, setQ] = useState('')
  const vis = opciones.filter(o => !q || sinTildes(o.nombre).includes(sinTildes(q))), set = new Set(marcadas)
  const grupos = [...new Set(vis.map(o => o.grupo || ''))]
  const pon = (ids, si) => onCambia(opciones.filter(o => ids.includes(o.id) ? si : set.has(o.id)).map(o => o.id))
  return <span data-elegir={data}>
    <button type="button" style={boton} onClick={e => { const b = e.currentTarget.getBoundingClientRect(); setQ(''); setPos(pos ? null : { top: b.bottom + 4, left: b.left, alto: window.innerHeight - b.bottom - 20 }) }}>
      {nombre}: <b>{marcadas.length}</b> de {opciones.length} ▾</button>
    {pos && typeof document !== 'undefined' && createPortal(<>
      <div onClick={() => setPos(null)} style={{ position: 'fixed', inset: 0, zIndex: 1990 }}/>
      <div data-lista-elegir={data} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setPos(null) } }}
        style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 2000, width: 400, maxWidth: '94vw', maxHeight: Math.min(pos.alto, 520), overflowY: 'auto', background: '#1b1e26', border: '1px solid #4c5263', borderRadius: 8, boxShadow: '0 10px 30px rgba(0,0,0,.6)', padding: 8, fontFamily: LETRA, fontSize: 13, color: '#e8eef6' }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 6, position: 'sticky', top: -8, background: '#1b1e26', padding: '8px 0' }}>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Escribe para buscar…" style={{ flex: 1, minWidth: 0, background: '#0d1117', border: '1px solid #4c5263', borderRadius: 6, color: 'inherit', padding: '5px 8px', fontSize: 13 }}/>
          {q && <button type="button" title="Limpiar" onClick={() => setQ('')} style={{ ...boton, padding: '4px 9px' }}>✕</button>}
          <button type="button" data-todas onClick={() => pon(vis.map(o => o.id), true)} style={{ ...boton, padding: '4px 9px' }}>Todas</button>
          <button type="button" data-ninguna onClick={() => pon(vis.map(o => o.id), false)} style={{ ...boton, padding: '4px 9px' }}>Ninguna</button>
        </div>
        {grupos.map(g => <div key={g}>
          {g && <div style={{ color: '#a8bfd4', fontSize: 12, padding: '8px 4px 3px' }}>{g}</div>}
          {vis.filter(o => (o.grupo || '') === g).map(o => <div key={o.id} role="checkbox" aria-checked={set.has(o.id)} tabIndex={0} data-casilla={o.id} onClick={() => pon([o.id], !set.has(o.id))} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pon([o.id], !set.has(o.id)) } }}
            style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '5px 6px', borderRadius: 5, cursor: 'pointer', background: set.has(o.id) ? 'rgba(0,212,255,.12)' : 'transparent' }}>
            <span style={{ width: 15, height: 15, borderRadius: 3, flexShrink: 0, border: `1px solid ${set.has(o.id) ? AZ : '#6b7488'}`, background: set.has(o.id) ? AZ : 'transparent', color: '#08101a', fontSize: 11, fontWeight: 800, lineHeight: '14px', textAlign: 'center' }}>{set.has(o.id) ? '✓' : ''}</span>
            <span>{o.nombre}</span></div>)}
        </div>)}
        {!vis.length && <div style={{ padding: 8, color: '#a8bfd4' }}>Nada con «{q}».</div>}
      </div></>, document.body)}
  </span>
}

// El interruptor de «Para hoy» (la Watchlist nueva, que lo usará).
const Interruptor = ({ si, onCambia, nombre }) => <button type="button" role="switch" aria-checked={!!si} aria-label={`En «Para hoy»: ${nombre}`} data-en-hoy={si ? 'si' : 'no'} onClick={e => { e.stopPropagation(); onCambia(!si) }}
  title={si ? 'Encendida: sus señales saldrán en «Para hoy», la parte de arriba de la Watchlist nueva, en cuanto esté lista' : 'Apagada. Enciéndela para que sus señales salgan en «Para hoy», la parte de arriba de la Watchlist nueva, en cuanto esté lista'}
  style={{ width: 34, height: 18, borderRadius: 9, border: `1px solid ${si ? VE : '#6b7488'}`, background: si ? 'rgba(47,208,141,.35)' : 'transparent', position: 'relative', cursor: 'pointer', padding: 0, verticalAlign: 'middle' }}>
  <i style={{ position: 'absolute', top: 2, left: si ? 17 : 2, width: 12, height: 12, borderRadius: 6, background: si ? VE : '#9db1c8', transition: 'left .15s' }}/></button>
const dia = (iso) => iso ? new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'
export const frenteAlAzar = (f) => f.azar?.mediana?.[2] != null ? f.r[2] - f.azar.mediana[2] : null

const Etiqueta = ({ r }) => <span data-resultado={r} style={{ display: 'inline-block', whiteSpace: 'nowrap', borderRadius: 10, padding: '1px 9px', fontSize: 12, border: `1px solid ${RESULTADOS[r].color}88`, background: `${RESULTADOS[r].color}18`, color: RESULTADOS[r].color }}>{RESULTADOS[r].nombre}</span>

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

function Pregunta({ ok, titulo, children }) {
  const c = ok == null ? '#4c5f78' : ok ? VE : RO
  return <div style={{ borderLeft: `3px solid ${c}`, padding: '1px 0 1px 11px', margin: '0 0 11px' }}><b>{ok == null ? '' : ok ? '✓ ' : '✕ '}{titulo}</b><div style={{ color: G }}>{children}</div></div>
}

function Detalle({ f, estrategia, onAbrir, antigua }) {
  const r = resultadoDe(f), dos = f.r[0] > f.sp.r[0] && f.r[1] > f.sp.r[1], az = f.azar
  return <div data-detalle-buscador style={{ fontSize: 13, lineHeight: 1.45 }}>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}><b style={{ fontSize: 15 }}>{f.estrategia}</b><Etiqueta r={r}/></div>
    <div style={{ color: G, marginBottom: 8 }}>{f.lista} · {f.valores} valores · {f.ajustes.posiciones} posiciones · {estrategia && intervaloDe(estrategia) === 'semanal' ? 'velas semanales' : 'velas diarias'} · calculada el {dia(f.cuando)}</div>
    {antigua && <div style={{ color: AM, marginBottom: 8 }}>⚠ {antigua}</div>}
    <button type="button" data-abrir-comparar title="Pone en «Comparar» los ajustes de esta combinación. Allí tienes un botón para volver a los tuyos." disabled={!estrategia} onClick={() => onAbrir(f)} style={{ ...boton, borderColor: AZ, color: AZ, fontWeight: 600, marginBottom: 12 }}>Abrir en «Comparar» ›</button>
    <Grafico f={f}/>
    <div style={{ marginTop: 12 }}>
      <Pregunta ok={f.r[2] > f.sp.r[2]} titulo="¿Gana al S&P 500 en los 10 años?">{nu(f.r[2])} % al año frente a {nu(f.sp.r[2])} %. El QQQ, {nu(f.qqq?.r[2])} %.</Pregunta>
      <Pregunta ok={dos} titulo="¿Y en los dos periodos?">{PERIODOS[0]}: {nu(f.r[0])} % (índice, {nu(f.sp.r[0])} %). {PERIODOS[1]}: {nu(f.r[1])} % (índice, {nu(f.sp.r[1])} %).</Pregunta>
      {az ? <Pregunta ok={az.pct[0] >= LISTON_AZAR && az.pct[1] >= LISTON_AZAR} titulo="¿Es mérito y no suerte?">Gana al {nu(az.pct[0], 0)} % de {az.n} copias al azar en {PERIODOS[0]} y al {nu(az.pct[1], 0)} % en {PERIODOS[1]}. Hace falta el {LISTON_AZAR} % en los dos. La copia típica gana un {nu(az.mediana[2])} % al año.</Pregunta>
        : <Pregunta titulo="¿Es mérito o suerte?">{f.tipo === 'hoy' ? 'Con una lista hecha hoy no se calcula.' : 'No se calcula, porque no gana al índice.'}</Pregunta>}
      <Pregunta ok={f.tipo === 'limpia'} titulo="¿La lista es limpia?">{f.tipo === 'limpia' ? `Sí: los valores que tenía en cada momento.${f.sinPrecios ? ` Faltan los precios de ${f.sinPrecios} empresas, casi todas desaparecidas.` : ''}` : f.tipo === 'casi' ? 'Casi: usa los datos de cada semana, pero solo entre empresas que siguen existiendo hoy.' : 'No: está hecha hoy, sabiendo qué valores subieron.'}</Pregunta>
      <Pregunta ok={null} titulo="Caídas y movimiento">Peor caída, −{nu(f.d[2])} % (índice, −{nu(f.sp.d[2])} %). {f.ops.toLocaleString('es-ES')} operaciones, con el {nu(f.invertido, 0)} % del dinero invertido de media.{f.orden ? ` Si cambia el orden de compra, entre ${nu(f.orden[0])} % y ${nu(f.orden[1])} % al año.` : ''}</Pregunta>
    </div>
  </div>
}

export default function Buscador({ estrategias = [], vistas: vistasLeidas = null, wlLists = [], watchlist = [], capital, comisiones, apiFetch, base, vista, onVista, onAbrir, almacen = null, inicial = null }) {
  const vistas = vistasLeidas || SIN_VISTAS   // null = aún se están leyendo
  const alm = almacen || (typeof window !== 'undefined' ? window.localStorage : null)
  const [g, setG] = useState(() => inicial || { v: 1, filas: {}, estrategias: null, listas: null, ajustes: null })
  const [listo, setListo] = useState(!!inicial)
  const [marcha, setMarcha] = useState(null)        // { hechas, total, nombre }
  const [avisos, setAvisos] = useState([]), [sel, setSel] = useState(null)
  const [fLista, setFLista] = useState(''), [fRes, setFRes] = useState('')
  const para = useRef(false), universos = useRef({})
  const filasRef = useRef(g.filas), [filasBd, setFilasBd] = useState(g.filas)
  const ponFilas = (fn) => { filasRef.current = fn(filasRef.current); setFilasBd(filasRef.current) }
  const [leyendo, setLeyendo] = useState(!inicial), [avisoBase, setAvisoBase] = useState(null)
  // Lo guardado, de la base. Lo que quedara en el navegador de antes de §426 se sube una vez y se quita de aquí.
  const lee = async () => {
    const local = alm ? leeBuscador(alm) : g
    try {
      const bd = await leerCombinaciones(base()), faltan = Object.values(local.filas).filter(f => f?.clave && f.r && !bd[f.clave])
      await guardarCombinaciones(base(), faltan)
      ponFilas(p => ({ ...Object.fromEntries(faltan.map(f => [f.clave, f])), ...bd, ...p }))
      setAvisoBase(null)
      if (Object.keys(local.filas).length) guarda({ filas: {} })
    } catch (e) { ponFilas(p => ({ ...local.filas, ...p })); setAvisoBase(`${e.message} Lo guardado no se ha perdido: vuelve a entrar para verlo.`) }
    setLeyendo(false)
  }
  useEffect(() => { if (listo) return; if (alm) setG(leeBuscador(alm)); setListo(true); lee() }, [])
  // Un cambio que va a la base: si falla, se deshace en pantalla y se dice.
  const enBase = async (clave, cambio, fn) => { const antes = filasRef.current[clave]; ponFilas(cambio); try { await fn(base()); setAvisoBase(null) } catch (e) { ponFilas(p => ({ ...p, [clave]: antes })); setAvisoBase(e.message) } }
  const guarda = (x) => { setG(p => { const n = typeof x === 'function' ? x(p) : { ...p, ...x }; if (alm) guardaBuscador(alm, n); return n }) }
  const ests = useMemo(() => estrategias.filter(esDeTarjetas).map(s => ({ ...s, nombre: s.name })).sort((a, b) => a.name.localeCompare(b.name, 'es')), [estrategias])
  const listas = useMemo(() => listasParaBuscar({ vistas, wlLists, watchlist }), [vistas, wlLists, watchlist])
  const eIds = (g.estrategias || ests.map(e => e.id)).filter(id => ests.some(e => e.id === id))
  const lIds = (g.listas || listas.filter(l => l.tipo !== 'hoy').slice(0, 3).map(l => l.id)).filter(id => listas.some(l => l.id === id))
  const posiciones = g.ajustes?.posiciones || 10
  const ajustes = { posiciones, capital: Number(capital) || 10000, comisiones: { compra: Number(comisiones?.compra) || 0, venta: Number(comisiones?.venta) || 0, porcentaje: Number(comisiones?.porcentaje) || 0 } }
  const total = eIds.length * lIds.length

  const reglaDe = (e) => huellaDe({ estrategia: e, simbolos: [], ajustes: null })
  const antiguaDe = (f) => {
    const e = ests.find(x => x.id === f.estrategiaId)
    if (!e) return 'Esa estrategia ya no existe.'
    const l = listas.find(x => x.id === f.listaId)
    if (!l && (f.listaId.startsWith('vista:') ? !vistasLeidas : !watchlist.length)) return null   // aún leyéndose
    if (!l) return f.listaId.startsWith('vista:') ? 'Esa vista del screener ya no existe.' : 'Esa lista ya no existe o está vacía.'
    if (f.regla !== reglaDe(e)) return 'La estrategia ha cambiado desde que se calculó: vuelve a pulsar «Calcular».'
    if (f.reglaLista && f.reglaLista !== l.regla) return `${l.tipo === 'hoy' ? 'Los valores de esa lista han cambiado' : 'Los filtros de esa vista han cambiado'} desde que se calculó: vuelve a pulsar «Calcular».`
    if (!mismosAjustes(f.ajustes, ajustes)) return 'Calculada con otros ajustes (posiciones, dinero o comisión): vuelve a pulsar «Calcular».'
    return null
  }
  const filas = useMemo(() => ordenaFilas(Object.values(filasBd).filter(f => ests.some(e => e.id === f.estrategiaId))), [filasBd, ests])
  const nombresListas = [...new Set(filas.map(f => f.lista))]
  const visibles = filas.filter(f => (!fLista || f.lista === fLista) && (!fRes || resultadoDe(f) === fRes))
  const elegida = visibles.find(f => f.clave === sel) || visibles[0] || null
  const cuentan = filas.filter(f => f.tipo !== 'hoy').length, indice = filas[0]

  const busca = async () => {
    para.current = false; setAvisos([])
    const errs = []; let hechas = 0
    for (const lid of lIds) {
      const l = listas.find(x => x.id === lid)
      let simbolos = l.simbolos, peticion = null, sinPrecios = 0
      setMarcha({ hechas, total, nombre: l.nombre })
      if (l.universo !== 'manual') {
        const cu = `${lid}|${l.regla}`   // con los filtros de ahora: si cambian, se vuelve a pedir
        try { universos.current[cu] ||= await cargaUniversoBt(l.universo, { ...base(), pideApi: apiFetch, vistas }) } catch (e) { errs.push(`${l.nombre}: ${e.message}`); hechas += eIds.length; setAvisos([...errs]); continue }
        const u = estadoUniversoBt({ universo: l.universo, datos: universos.current[cu], fromDate: DESDE, toDate: HASTA, estrategias: ['x'] })
        if (!u.activo) { errs.push(`${l.nombre}: ${u.motivo}`); hechas += eIds.length; setAvisos([...errs]); continue }
        simbolos = u.universo.simbolos; peticion = u.peticion; sinPrecios = u.universo.sinPrecios?.length || 0
      }
      for (const eid of eIds) {
        if (para.current) { setMarcha(null); return }
        const e = ests.find(x => x.id === eid), clave = claveDe(eid, lid), huella = huellaDe({ estrategia: e, simbolos, peticion, ajustes })
        setMarcha({ hechas, total, nombre: `${e.name} en ${l.nombre}` })
        const ya = filasRef.current[clave], pon = async (f) => { ponFilas(p => ({ ...p, [clave]: { ...f, enHoy: !!p[clave]?.enHoy } })); await guardarCombinaciones(base(), [f]) }
        if (ya?.huella === huella) {   // ya calculada: si el cambio no toca a los valores del periodo, sigue valiendo
          if (ya.reglaLista !== l.regla) { try { await pon({ ...ya, reglaLista: l.regla }) } catch (x) { setAvisoBase(x.message) } }
        } else {
          try {
            const res = await apiFetch('/api/multibacktest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...cuerpoDe({ estrategia: e, simbolos, peticion, ajustes }), buscador: { copias: l.tipo === 'hoy' ? 0 : COPIAS, ordenes: ORDENES, semilla: clave } }) })
            const j = await res.json().catch(() => null)
            if (!res.ok || !j?.r || !j.sp) throw new Error(j?.error || `error ${res.status}`)
            await pon({ ...j, clave, huella, regla: reglaDe(e), reglaLista: l.regla, estrategiaId: eid, estrategia: e.name, listaId: lid, lista: l.nombre, tipo: l.tipo, sinPrecios, ajustes, cuando: new Date().toISOString() })
          } catch (x) { errs.push(`${e.name} en ${l.nombre}: ${x.message}`); setAvisos([...errs]) }
        }
        hechas++
      }
    }
    setMarcha(null)
  }

  const th = { padding: '6px 7px', color: G, fontWeight: 600, textAlign: 'right', lineHeight: 1.2, verticalAlign: 'bottom', position: 'sticky', top: 0, background: F, borderBottom: `1px solid ${BORDE}`, zIndex: 1 }
  const td = { padding: '6px 7px', textAlign: 'right', whiteSpace: 'nowrap', borderBottom: `1px solid ${BORDE}`, fontVariantNumeric: 'tabular-nums' }
  const fila = (n, x, otro, conQ) => <tr key={n} style={{ color: G }}><td style={td} colSpan={2}/><td style={{ ...td, textAlign: 'left' }} colSpan={2}>{n}, comprar y mantener</td><td style={td}>{nu(x.r[2])} %</td><td style={td}>{conQ ? sg(x.r[2] - otro.r[2]) : ''}</td><td style={td}/><td style={td}>−{nu(x.d[2], 0)} %</td><td style={td} colSpan={2}/></tr>
  return <div data-buscador style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, fontFamily: LETRA, fontSize: 13, color: T }}>
    <PestanasBacktesting vista={vista} onVista={onVista}/>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '10px 12px', borderBottom: `1px solid ${BORDE}`, flexShrink: 0 }}>
      <ElegirVarios nombre="Estrategias" data="estrategias" opciones={ests} marcadas={eIds} onCambia={ids => guarda({ estrategias: ids })}/>
      <ElegirVarios nombre="Listas" data="listas" opciones={listas} marcadas={lIds} onCambia={ids => guarda({ listas: ids })}/>
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }} title="Cuántos valores puede tener la cartera a la vez. Con 10, cada compra usa como mucho el 10 % del dinero.">Posiciones
        <input type="number" min={1} max={50} value={posiciones} data-posiciones onChange={e => guarda({ ajustes: { posiciones: Math.max(1, Math.min(50, Math.trunc(Number(e.target.value)) || 1)) } })} style={{ width: 58, background: 'var(--bg3)', border: `1px solid ${BORDE}`, borderRadius: 6, color: T, padding: '5px 7px', fontSize: 13 }}/></span>
      <span style={{ color: G }} title="El dinero inicial y las comisiones son los que tengas en «Comparar»">{ajustes.capital.toLocaleString('es-ES')} € · {nu(ajustes.comisiones.compra, 2)} € por compra · 2016–2025</span>
      {marcha ? <button type="button" data-parar onClick={() => { para.current = true }} style={{ ...boton, borderColor: RO, color: RO }}>■ Parar</button>
        : <button type="button" data-buscar disabled={!total || !listo || leyendo} onClick={busca} style={{ ...boton, borderColor: AZ, background: 'rgba(0,212,255,.16)', color: total ? AZ : G, fontWeight: 700 }}>▶ Calcular {total} {total === 1 ? 'combinación' : 'combinaciones'}</button>}
      <Ayuda texto={AYUDA} etiqueta="Cómo funciona «Mejores combinaciones»"/>
    </div>
    {marcha && <div data-marcha style={{ padding: '8px 12px', borderBottom: `1px solid ${BORDE}`, flexShrink: 0 }}>
      <div style={{ color: G, marginBottom: 5 }}>{marcha.hechas} de {marcha.total} · {marcha.nombre}…</div>
      <div style={{ height: 4, borderRadius: 2, background: 'rgba(0,212,255,.12)' }}><div style={{ width: `${marcha.hechas / Math.max(1, marcha.total) * 100}%`, height: '100%', borderRadius: 2, background: AZ, transition: 'width .3s' }}/></div></div>}
    {!!avisos.length && <div role="status" style={{ padding: '7px 12px', color: AM, borderBottom: `1px solid ${BORDE}`, flexShrink: 0 }}>{avisos.map((a, i) => <div key={i}>⚠ No se ha podido probar. {a}</div>)}</div>}
    {avisoBase && <div role="status" data-aviso-base style={{ padding: '7px 12px', color: AM, borderBottom: `1px solid ${BORDE}`, flexShrink: 0 }}>⚠ {avisoBase}</div>}
    {!filas.length ? <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: G, padding: 24 }}><div style={{ maxWidth: 460, lineHeight: 1.5 }}>{leyendo ? 'Leyendo lo guardado…' : <><div style={{ fontSize: 30, marginBottom: 8 }}>🏆</div><b style={{ color: T }}>¿Qué combinación gana al S&P 500?</b><br/>Elige estrategias y listas arriba y pulsa «Calcular». Los resultados van saliendo aquí y se quedan guardados.</>}</div></div>
      : <div style={{ flex: 1, minHeight: 0, display: 'flex', flexWrap: 'wrap', overflow: 'auto' }}>
        <div style={{ flex: '5 1 620px', minWidth: 0, display: 'flex', flexDirection: 'column', maxHeight: '100%' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '8px 12px' }}>
            <DesplegableBuscador data="filtro-lista" prefijo="Lista:" etiqueta={fLista || 'Todas'} elegida={fLista} onElige={setFLista} opciones={[{ valor: '', texto: 'Todas' }, ...nombresListas.map(n => ({ valor: n, texto: n }))]}/>
            <DesplegableBuscador data="filtro-resultado" prefijo="Resultado:" etiqueta={fRes ? RESULTADOS[fRes].nombre : 'Todos'} elegida={fRes} onElige={setFRes} opciones={[{ valor: '', texto: 'Todos' }, ...Object.entries(RESULTADOS).map(([k, v]) => ({ valor: k, texto: v.nombre }))]}/>
            <span style={{ color: G }} title="Cuantas más combinaciones pruebes, más fácil es que alguna gane por suerte">{Object.keys(RESULTADOS).slice(0, 2).map(k => { const n = filas.filter(f => resultadoDe(f) === k).length; return `${n} ${RESULTADOS[k].nombre.toLowerCase()}${n === 1 ? '' : 's'}` }).join(' · ')} de {cuentan} probadas que cuentan</span>
          </div>
          <div style={{ overflow: 'auto', flex: 1 }}><table data-tabla-buscador style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
            <thead><tr>{[['Para hoy', 'left', 'Enciende las que quieras que avisen en «Para hoy», la parte de arriba de la Watchlist nueva, en cuanto esté lista'], ['Resultado', 'left'], ['Estrategia', 'left'], ['Lista', 'left'], ['Al año', '', 'Lo ganado al año, de media, de 2016 a 2025'], ['Frente al S&P', '', 'Puntos al año por encima o por debajo del S&P 500'], ['Frente al azar', '', 'Puntos al año de más (o de menos) que la copia típica, que compra esos mismos valores en días al azar. En rojo, la estrategia resta: lo bueno es la lista'], ['Peor caída', '', 'La mayor bajada desde un máximo'], ['Calculada', '', 'El día en que se calculó. Es una foto: si algo cambia, sale ⚠'], ['', '']].map(([n, a, t]) => <th key={n || 'papelera'} title={t} style={{ ...th, textAlign: a || 'right' }}>{n}</th>)}</tr></thead>
            <tbody>
              {fila('S&P 500', indice.sp, indice.qqq, false)}{indice.qqq && fila('QQQ', indice.qqq, indice.sp, true)}
              {visibles.map(f => { const on = f === elegida, ant = antiguaDe(f), az = frenteAlAzar(f), e = ests.find(x => x.id === f.estrategiaId); return <tr key={f.clave} data-fila={f.clave} tabIndex={0} aria-selected={on} onClick={() => setSel(f.clave)} onKeyDown={e => { if (e.key === 'Enter') setSel(f.clave) }} style={{ cursor: 'pointer', background: on ? 'rgba(0,212,255,.12)' : 'transparent', opacity: ant ? 0.6 : 1 }}>
                <td style={{ ...td, textAlign: 'left' }}><Interruptor si={f.enHoy} nombre={`${f.estrategia} en ${f.lista}`} onCambia={si => enBase(f.clave, p => ({ ...p, [f.clave]: { ...p[f.clave], enHoy: si } }), c => encenderCombinacion(c, f.clave, si))}/></td>
                <td style={{ ...td, textAlign: 'left' }}><Etiqueta r={resultadoDe(f)}/>{ant && <span data-antigua title={ant} style={{ color: AM, marginLeft: 5 }}>⚠</span>}</td>
                <td style={{ ...td, textAlign: 'left', whiteSpace: 'normal' }}>{f.estrategia} <PastillaVelas porDefecto={intervaloDe(e)} title="Las velas con las que se ha calculado"/></td><td style={{ ...td, textAlign: 'left', whiteSpace: 'normal', color: G }}>{f.lista}</td>
                <td style={{ ...td, fontWeight: 700 }}>{nu(f.r[2])} %</td><td style={{ ...td, color: color(f.r[2] - f.sp.r[2]) }}>{sg(f.r[2] - f.sp.r[2])}</td><td data-frente-azar title={az == null ? (f.tipo === 'hoy' ? 'Con una lista hecha hoy no se calcula' : 'No se calcula, porque no gana al índice') : `La copia típica gana un ${nu(f.azar.mediana[2])} % al año. Gana al ${nu(f.azar.pct[2], 0)} % de las copias.`} style={{ ...td, color: az == null ? G : color(az) }}>{sg(az)}</td><td style={td}>−{nu(f.d[2], 0)} %</td>
                <td title={`Calculada el ${dia(f.cuando)}, con precios de 2016 a 2025`} style={{ ...td, color: G }}>{dia(f.cuando).slice(0, 5)}</td>
                <td style={td}><button type="button" data-borrar-fila={f.clave} aria-label={`Borrar ${f.estrategia} en ${f.lista}`} title="Borrar este resultado (se puede volver a calcular). La estrategia y la lista no se tocan." onClick={x => { x.stopPropagation(); enBase(f.clave, p => { const { [f.clave]: _, ...r } = p; return r }, c => borrarCombinacion(c, f.clave)) }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 2 }}><Papelera/></button></td></tr> })}
              {!visibles.length && <tr><td colSpan={10} style={{ ...td, textAlign: 'left', color: G }}>Ninguna combinación con ese filtro.</td></tr>}
            </tbody></table></div>
        </div>
        {elegida && <div style={{ flex: '2 1 340px', minWidth: 0, maxHeight: '100%', overflow: 'auto', borderLeft: `1px solid ${BORDE}`, padding: 14 }}><Detalle f={elegida} estrategia={ests.find(e => e.id === elegida.estrategiaId)} antigua={antiguaDe(elegida)} onAbrir={onAbrir}/></div>}
      </div>}
  </div>
}

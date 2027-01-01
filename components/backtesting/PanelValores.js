// components/backtesting/PanelValores.js — Backtesting › Comparar (§496): UN SOLO botón «Valores», debajo de «Ejecutar». Dentro, un único
// buscador encuentra a la vez tus listas, los valores sueltos y las listas que cambian con el tiempo (vistas del screener, Nasdaq-100,
// S&P 500). Antes eran un desplegable «Valores», otro «＋ Lista» y la lista de casillas de la barra (§442, §495).
//   · Una lista tuya marca o quita todos sus valores (– = solo algunos); se pueden sumar varias y valores sueltos.
//   · Las que cambian con el tiempo van solas: al marcar una lista o un valor se deja de usar. Su × vuelve a lo que había marcado.
// Debajo del botón, los avisos de siempre del universo (PanelUniverso). Los planes siguen con SelectorValores.js.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { T } from '../../lib/tono'
import PanelUniverso, { opcionesUniverso } from './PanelUniverso'
import { filtraOpciones } from '../BarraGrafico'
import ConLimpiar from '../LimpiarBusqueda'
import BuilderAyuda from '../BuilderAyuda'
import { filtraValores } from '../../lib/builder/buscar'

export const valoresDeLista = (nombre, watchlist, wlLists) => {
  const ids = new Set((wlLists || []).filter(l => l.name === nombre).map(l => l.id))
  return [...new Set((watchlist || []).filter(w => (w.list_ids || []).some(id => ids.has(id))).map(w => w.symbol))]
}
const iguales = (a, b) => a.length === b.length && a.every(s => b.includes(s))
// La lista cuyos valores son justo los marcados (o null).
export const listaMarcada = (marcados, watchlist, wlLists) => !marcados?.length ? null
  : (wlLists || []).find(l => iguales(valoresDeLista(l.name, watchlist, wlLists), marcados))?.name ?? null
// Las listas que cambian con el tiempo: [{ valor, texto, grupo }].
export const opcionesCambian = (vistas) => {
  const ops = opcionesUniverso(vistas).filter(o => o.valor !== 'manual'), deVista = (o) => o.valor.startsWith('vista:')
  return [...ops.filter(deVista).map(o => ({ ...o, grupo: 'Vistas del screener, como estaban cada semana (solo una)' })),
    ...ops.filter(o => !deVista(o)).map(o => ({ ...o, grupo: 'Nasdaq-100 y S&P 500 (solo una)' }))]
}
// Lo que dice el botón.
export const textoElegidos = ({ universo, marcados, watchlist, wlLists, vistas }) => {
  if (universo !== 'manual') return opcionesCambian(vistas).find(o => o.valor === universo)?.texto || 'Vista del screener'
  if (!marcados.length) return 'elige…'
  const l = listaMarcada(marcados, watchlist, wlLists)
  return l ? `${l} · ${marcados.length}` : marcados.slice(0, 3).join(', ') + (marcados.length > 3 ? ` y ${marcados.length - 3} más` : '')
}
const AYUDA = `De dónde salen los valores de la prueba.

«Tus listas»: los valores que tiene hoy esa lista. Puedes marcar varias y añadir o quitar valores sueltos. Si la has hecho hoy, ya sabes cuáles han subido, y el resultado sale mejor de lo que habría sido de verdad.

«Vistas del screener»: cada lunes, las empresas que pasaban la vista esa semana, de las que estaban entonces en el S&P 500 o el Nasdaq-100 («Tus listas» no cuentan en el pasado). Ejemplo: si una empresa la pasa desde marzo de 2020, antes no se compra.

«Nasdaq-100 y S&P 500»: las empresas que estaban en el índice en cada momento, o unas pocas del Nasdaq-100 elegidas cada año.

En las vistas y en los índices, lo comprado sigue hasta que lo vende la estrategia, aunque el valor salga de la lista. Por eso van solas: no se mezclan con valores sueltos.`

const GRIS = '#9a9eab', MAX_ETIQUETAS = 12
const sGrupo = { fontSize: 11, color: GRIS, margin: '9px 4px 3px', textTransform: 'uppercase', letterSpacing: '0.04em' }
const sEnlace = { background: 'transparent', border: 'none', padding: '2px 4px', cursor: 'pointer', fontSize: 12.5 }
// Una fila: casilla (✓ entera, – a medias) o redonda (solo una), el nombre y una nota a la derecha.
function FilaValor({ estado, redonda = false, nombre, nota, fuerte = false, estrella = false, onClick, ...datos }) {
  return (
    <div {...datos} role={redonda ? 'radio' : 'checkbox'} aria-checked={estado === 'medio' ? 'mixed' : estado === 'si'} onClick={onClick}
      onMouseOver={e => { e.currentTarget.style.background = T('#2a2e39') }} onMouseOut={e => { e.currentTarget.style.background = 'transparent' }}
      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', borderRadius: 5, cursor: 'pointer', fontSize: 13, color: '#e2e5ec' }}>
      <span style={{ width: 15, height: 15, flexShrink: 0, borderRadius: redonda ? '50%' : 3, border: `1.5px solid ${estado ? 'var(--accent)' : '#5b7596'}`, background: estado === 'si' ? 'var(--accent)' : 'transparent',
        color: estado === 'si' ? '#000' : 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, lineHeight: 1 }}>{redonda ? '' : estado === 'si' ? '✓' : estado === 'medio' ? '–' : ''}</span>
      <span style={{ fontWeight: fuerte ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: fuerte ? 0 : 1 }}>{nombre}</span>
      {estrella && <span style={{ color: '#ffd166', fontSize: 12 }}>★</span>}
      <span style={{ marginLeft: 'auto', paddingLeft: 8, fontSize: 12, color: GRIS, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nota}</span>
    </div>)
}

export default function PanelValores({ mcOnlyFavs, mcSearch, mcSelected, mcUniverso, mcUniversoDatos, setMcOnlyFavs, setMcSearch, setMcSelected, setMcUniverso, setMcUniversoDatos, watchlist, wlLists, vistas = [], estado = null }) {
  const [pos, setPos] = useState(null)            // null = cerrado
  const [arriba, setArriba] = useState([])        // los que estaban marcados al abrir: salen primero (y no saltan de sitio al marcar)
  const boton = useRef(null), entrada = useRef(null)
  const manual = mcUniverso === 'manual', q = mcSearch || '', marcados = useMemo(() => new Set(manual ? mcSelected : []), [manual, mcSelected])
  const limpia = () => { setMcSearch(''); setMcOnlyFavs(false) }
  const cierra = () => setPos(null)
  const abre = () => {
    const b = boton.current?.getBoundingClientRect(); if (!b) return
    limpia(); setArriba(manual ? mcSelected : [])
    setPos({ top: b.bottom + 4, left: Math.max(4, Math.min(b.left, window.innerWidth - 408)), alto: Math.max(260, window.innerHeight - b.bottom - 16) })
  }
  const abierto = !!pos
  useEffect(() => {
    if (!abierto) return
    const t = setTimeout(() => entrada.current?.focus({ preventScroll: true }), 0)
    window.addEventListener('resize', cierra)
    return () => { clearTimeout(t); window.removeEventListener('resize', cierra) }
  }, [abierto])

  // Lo que se ve con lo escrito (y la ★).
  const listas = useMemo(() => (wlLists || []).map(l => ({ nombre: l.name, valores: valoresDeLista(l.name, watchlist, wlLists) })).filter(l => l.valores.length), [watchlist, wlLists])
  const todos = useMemo(() => {
    const m = new Map((watchlist || []).map(w => [w.symbol, { simbolo: w.symbol, nombre: w.name || '', fav: !!w.favorite }]))
    for (const s of mcSelected) if (!m.has(s)) m.set(s, { simbolo: s, nombre: '', fav: false })   // marcados desde fuera que no están en la Watchlist
    return [...m.values()].sort((a, b) => (a.nombre || a.simbolo).localeCompare(b.nombre || b.simbolo))
  }, [watchlist, mcSelected])
  const verListas = mcOnlyFavs ? [] : filtraOpciones(listas.map(l => ({ ...l, texto: l.nombre })), q)
  const verValores = useMemo(() => {
    const p = new Set(arriba), v = filtraValores(mcOnlyFavs ? todos.filter(x => x.fav) : todos, q)
    return q.trim() ? v : [...v.filter(x => p.has(x.simbolo)), ...v.filter(x => !p.has(x.simbolo))]
  }, [todos, q, mcOnlyFavs, arriba])
  const verCambian = mcOnlyFavs ? [] : filtraOpciones(opcionesCambian(vistas), q)

  // Marcar: con una vista o un índice puestos, se deja de usar y se empieza solo con lo que se marca.
  const pon = (simbolos, quita) => {
    const base = manual ? mcSelected : [], s = new Set(simbolos)
    if (!manual) setMcUniverso('manual')
    setMcSelected(quita ? base.filter(x => !s.has(x)) : [...base, ...simbolos.filter(x => !marcados.has(x))])
  }
  const pulsaValor = (v) => pon([v.simbolo], marcados.has(v.simbolo))
  const estadoLista = (l) => { const n = l.valores.filter(s => marcados.has(s)).length; return { n, estado: n === l.valores.length ? 'si' : n ? 'medio' : null } }
  const pulsaLista = (l) => pon(l.valores, estadoLista(l).estado === 'si')
  const pulsaCambia = (o) => setMcUniverso(o.valor === mcUniverso ? 'manual' : o.valor)
  const primera = () => { if (!q.trim()) return; if (verListas[0]) pulsaLista(verListas[0]); else if (verValores[0]) pulsaValor(verValores[0]); else if (verCambian[0]) pulsaCambia(verCambian[0]) }

  const texto = textoElegidos({ universo: mcUniverso, marcados: mcSelected, watchlist, wlLists, vistas }), hay = !manual || mcSelected.length > 0
  const etiqueta = (clave, t, onQuita, titulo) => (
    <span key={clave} data-etiqueta-valor={clave} style={{ display: 'inline-flex', alignItems: 'center', background: 'rgba(0,212,255,0.10)', border: '1px solid rgba(0,212,255,0.35)', color: 'var(--accent)', borderRadius: 11, padding: '1px 3px 1px 8px', fontSize: 12, maxWidth: '100%' }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</span>
      <button type="button" aria-label={titulo} title={titulo} onClick={onQuita} style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 13, padding: '0 5px', lineHeight: 1 }}>×</button>
    </span>)
  const grupos = []
  for (const o of verCambian) { const u = grupos[grupos.length - 1]; if (u && u.g === o.grupo) u.os.push(o); else grupos.push({ g: o.grupo, os: [o] }) }
  return (<>
    <div style={{ padding: '7px 10px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
      <button type="button" ref={boton} data-boton-valores="" aria-expanded={abierto} onClick={() => abierto ? cierra() : abre()} title={manual && mcSelected.length ? mcSelected.join(', ') : 'Elige listas, valores sueltos, una vista o un índice'}
        style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px', borderRadius: 6, cursor: 'pointer', textAlign: 'left', fontSize: 13, fontWeight: 600,
          background: abierto ? 'rgba(52,163,65,0.18)' : 'rgba(52,163,65,0.10)', border: '1px solid rgba(52,163,65,0.55)', color: '#7ee2a0' }}>
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><span style={{ fontWeight: 400 }}>Valores: </span><span data-texto-valores="">{texto}</span></span>
        <span style={{ fontSize: 10, flexShrink: 0 }}>{abierto ? '▴' : '▾'}</span>
      </button>
      <BuilderAyuda texto={AYUDA} etiqueta="De dónde salen los valores"/>
    </div>
    {!manual && <PanelUniverso {...{ mcUniverso, mcUniversoDatos, setMcUniverso, setMcUniversoDatos, estado }} soloAvisos/>}
    {abierto && typeof document !== 'undefined' && createPortal(<>
      <div data-fuera-valores="" onClick={cierra} style={{ position: 'fixed', inset: 0, zIndex: 1990 }}/>
      <div data-panel-valores="" style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 2000, width: 400, maxWidth: 'calc(100vw - 8px)', maxHeight: pos.alto, display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
        background: '#1b1e26', border: '1px solid #4c5263', borderRadius: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.6)', padding: 8, color: '#e2e5ec', fontSize: 13 }}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); cierra() } }}>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <ConLimpiar valor={q} onLimpia={() => setMcSearch('')} bloque estilo={{ flex: 1, minWidth: 0 }}>
            <input ref={entrada} type="text" data-busca-valores="" value={q} onChange={e => setMcSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') primera() }} placeholder="Busca una lista, un valor o una vista…"
              style={{ background: '#10131a', color: '#fff', border: '1px solid #3a3f4d', borderRadius: 6, padding: '7px 9px', fontSize: 13 }}/></ConLimpiar>
          <button type="button" data-solo-favoritos="" aria-pressed={!!mcOnlyFavs} onClick={() => setMcOnlyFavs(f => !f)} title={mcOnlyFavs ? 'Ver todos' : 'Ver solo tus favoritos'}
            style={{ flexShrink: 0, width: 32, borderRadius: 6, cursor: 'pointer', fontSize: 14, background: mcOnlyFavs ? 'rgba(255,209,102,0.15)' : 'transparent', border: `1px solid ${mcOnlyFavs ? '#ffd166' : '#3a3f4d'}`, color: mcOnlyFavs ? '#ffd166' : GRIS }}>★</button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', margin: '8px 0 6px', flexShrink: 0 }}>
          {!manual ? etiqueta(mcUniverso, texto, () => setMcUniverso('manual'), mcSelected.length ? 'Dejar de usarla y volver a los valores que tenías marcados' : 'Dejar de usarla')
            : mcSelected.slice(0, MAX_ETIQUETAS).map(s => etiqueta(s, s, () => pon([s], true), `Quitar ${s}`))}
          {manual && mcSelected.length > MAX_ETIQUETAS && <span style={{ color: GRIS, fontSize: 12 }}>y {mcSelected.length - MAX_ETIQUETAS} más</span>}
          {!hay && <span style={{ color: GRIS, fontSize: 12.5 }}>Nada elegido todavía.</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, borderBottom: '1px solid #333947', paddingBottom: 5 }}>
          <span data-cuantos="" style={{ fontSize: 12, color: GRIS }}>{manual ? `${mcSelected.length} ${mcSelected.length === 1 ? 'elegido' : 'elegidos'}` : 'No se mezcla con valores sueltos'}</span>
          <span style={{ marginLeft: 'auto' }}/>
          {(q.trim() || mcOnlyFavs) && verValores.some(v => !marcados.has(v.simbolo)) && <button type="button" data-marca-vistos="" onClick={() => pon(verValores.map(v => v.simbolo), false)} style={{ ...sEnlace, color: 'var(--accent)' }}>Marcar los {verValores.length} que se ven</button>}
          {hay && <button type="button" data-quita-todo="" onClick={() => { if (!manual) setMcUniverso('manual'); setMcSelected([]) }} style={{ ...sEnlace, color: '#ff8fa0' }}>Quitar todo</button>}
        </div>
        <div data-lista-valores="" style={{ overflowY: 'auto', flex: '1 1 auto', minHeight: 0 }}>
          {verListas.length > 0 && <div style={sGrupo}>Tus listas, tal como están hoy</div>}
          {verListas.map(l => { const { n, estado: e } = estadoLista(l), t = l.valores.length; return <FilaValor key={l.nombre} data-fila-lista={l.nombre} estado={e} nombre={l.nombre} nota={e === 'medio' ? `${n} de ${t}` : `${t} ${t === 1 ? 'valor' : 'valores'}`} onClick={() => pulsaLista(l)}/> })}
          {verValores.length > 0 && <div style={sGrupo}>{mcOnlyFavs ? 'Tus favoritos' : 'Valores sueltos'}</div>}
          {verValores.map(v => <FilaValor key={v.simbolo} data-fila-valor={v.simbolo} estado={marcados.has(v.simbolo) ? 'si' : null} nombre={v.simbolo} nota={v.nombre} fuerte estrella={v.fav} onClick={() => pulsaValor(v)}/>)}
          {grupos.map(({ g, os }) => <div key={g}><div style={sGrupo}>{g}</div>{os.map(o => <FilaValor key={o.valor} data-fila-cambia={o.valor} redonda estado={o.valor === mcUniverso ? 'si' : null} nombre={o.texto} onClick={() => pulsaCambia(o)}/>)}</div>)}
          {!verListas.length && !verValores.length && !verCambian.length && <div style={{ color: GRIS, padding: '10px 4px' }}>{q.trim() ? `Nada con «${q}».` : 'Aún no tienes favoritos.'}</div>}
        </div>
      </div>
    </>, document.body)}
  </>)
}

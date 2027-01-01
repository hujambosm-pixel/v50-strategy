// components/backtesting/BotonElegir.js — Backtesting › Comparar (§497): la pieza común de los botones «Valores» y «Estrategias»: el botón
// (qué es, cuántos hay y cuáles) y su ventana opaca, con el buscador arriba, lo elegido con su ×, una línea de acciones y la lista, que es
// lo único que se desplaza. `clave` da nombre a sus marcas: data-boton-valores, data-panel-estrategias, data-busca-valores…
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { T } from '../../lib/tono'
import ConLimpiar from '../LimpiarBusqueda'
import BuilderAyuda from '../BuilderAyuda'

export const GRIS = '#9a9eab'
export const sGrupo = { fontSize: 11, color: GRIS, margin: '9px 4px 3px', textTransform: 'uppercase', letterSpacing: '0.04em' }
export const sEnlace = { background: 'transparent', border: 'none', padding: '2px 4px', cursor: 'pointer', fontSize: 12.5 }
// Una fila: casilla (✓ entera, – a medias) o redonda (solo una), el nombre y una nota a la derecha.
export function FilaElegir({ estado, color = null, redonda = false, nombre, nota, fuerte = false, estrella = false, onClick, ...datos }) {
  return (
    <div {...datos} role={redonda ? 'radio' : 'checkbox'} aria-checked={estado === 'medio' ? 'mixed' : estado === 'si'} onClick={onClick}
      onMouseOver={e => { e.currentTarget.style.background = T('#2a2e39') }} onMouseOut={e => { e.currentTarget.style.background = 'transparent' }}
      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', borderRadius: 5, cursor: 'pointer', fontSize: 13, color: '#e2e5ec' }}>
      <span style={{ width: 15, height: 15, flexShrink: 0, borderRadius: redonda ? '50%' : 3, border: `1.5px solid ${estado ? 'var(--accent)' : '#5b7596'}`, background: estado === 'si' ? 'var(--accent)' : 'transparent',
        color: estado === 'si' ? '#000' : 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, lineHeight: 1 }}>{redonda ? '' : estado === 'si' ? '✓' : estado === 'medio' ? '–' : ''}</span>
      <span style={{ fontWeight: fuerte ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: fuerte ? 0 : 1 }}>{nombre}</span>
      {color && <span style={{ width: 9, height: 9, borderRadius: '50%', background: color, flexShrink: 0, order: -1 }}/>}
      {estrella && <span style={{ color: '#ffd166', fontSize: 12 }}>★</span>}
      <span style={{ marginLeft: 'auto', paddingLeft: 8, fontSize: 12, color: GRIS, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nota}</span>
    </div>)
}
// Lo elegido, arriba: el nombre (con su color si lo tiene) y su ×.
export function EtiquetaElegido({ clave, texto, titulo, onQuita, color = null, ...datos }) {
  return (
    <span {...datos} style={{ display: 'inline-flex', alignItems: 'center', background: 'rgba(0,212,255,0.10)', border: '1px solid rgba(0,212,255,0.35)', color: 'var(--accent)', borderRadius: 11, padding: '1px 3px 1px 8px', fontSize: 12, maxWidth: '100%', boxSizing: 'border-box' }}>
      {color && <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0, marginRight: 5 }}/>}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{texto}</span>
      <button type="button" aria-label={titulo} title={titulo} onClick={onQuita} style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 13, padding: '0 5px', lineHeight: 1 }}>×</button>
    </span>)
}

// plano: sin fondo ni márgenes (dentro de una pieza de un plan). cuantos: null = no se dice. junto: un botón al lado del buscador. alAbrir: antes de abrir. Intro en el buscador → onIntro.
export default function BotonElegir({ clave, rotulo, cuantos = null, texto, title, ayuda = null, etiquetaAyuda, busca, setBusca, pista, junto = null, etiquetas, acciones, alAbrir, onIntro, plano = false, children }) {
  const [pos, setPos] = useState(null)            // null = cerrado
  const boton = useRef(null), entrada = useRef(null), abierto = !!pos, cierra = () => setPos(null), d = (n, v = '') => ({ [`data-${n}-${clave}`]: v })
  const abre = () => {
    const b = boton.current?.getBoundingClientRect(); if (!b) return
    alAbrir?.()
    setPos({ top: b.bottom + 4, left: Math.max(4, Math.min(b.left, window.innerWidth - 408)), alto: Math.max(260, window.innerHeight - b.bottom - 16) })
  }
  useEffect(() => {
    if (!abierto) return
    const t = setTimeout(() => entrada.current?.focus({ preventScroll: true }), 0)
    window.addEventListener('resize', cierra)
    return () => { clearTimeout(t); window.removeEventListener('resize', cierra) }
  }, [abierto])
  return (<>
    <div style={{ padding: plano ? 0 : '6px 10px', background: plano ? 'transparent' : 'var(--bg2)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
      <button type="button" ref={boton} {...d('boton')} aria-expanded={abierto} onClick={() => abierto ? cierra() : abre()} title={title}
        style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px', borderRadius: 6, cursor: 'pointer', textAlign: 'left', fontSize: 13, fontWeight: 600,
          background: abierto ? 'rgba(52,163,65,0.18)' : 'rgba(52,163,65,0.10)', border: '1px solid rgba(52,163,65,0.55)', color: '#7ee2a0' }}>
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><span style={{ fontWeight: 400 }}>{rotulo}{cuantos ? <> (<b {...d('numero')}>{cuantos}</b>)</> : null}: </span><span {...d('texto')}>{texto}</span></span>
        <span style={{ fontSize: 10, flexShrink: 0 }}>{abierto ? '▴' : '▾'}</span>
      </button>
      {ayuda && <BuilderAyuda texto={ayuda} etiqueta={etiquetaAyuda}/>}
    </div>
    {abierto && typeof document !== 'undefined' && createPortal(<>
      <div {...d('fuera')} onClick={cierra} style={{ position: 'fixed', inset: 0, zIndex: 1990 }}/>
      <div {...d('panel')} style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 2000, width: 400, maxWidth: 'calc(100vw - 8px)', maxHeight: pos.alto, display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
        background: '#1b1e26', border: '1px solid #4c5263', borderRadius: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.6)', padding: 8, color: '#e2e5ec', fontSize: 13 }}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); cierra() } }}>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <ConLimpiar valor={busca} onLimpia={() => setBusca('')} bloque estilo={{ flex: 1, minWidth: 0 }}>
            <input ref={entrada} type="text" {...d('busca')} value={busca} onChange={e => setBusca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && busca.trim()) onIntro?.() }} placeholder={pista}
              style={{ background: '#10131a', color: '#fff', border: '1px solid #3a3f4d', borderRadius: 6, padding: '7px 9px', fontSize: 13 }}/></ConLimpiar>
          {junto}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', margin: '8px 0 6px', flexShrink: 0 }}>{etiquetas}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, borderBottom: '1px solid #333947', paddingBottom: 5 }}>{acciones}</div>
        <div {...d('lista')} style={{ overflowY: 'auto', flex: '1 1 auto', minHeight: 0 }}>{children}</div>
      </div>
    </>, document.body)}
  </>)
}

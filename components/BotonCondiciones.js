// components/BotonCondiciones.js — «⚙ 10 años · 10.000 €»: con qué condiciones se calcula la estrategia del gráfico (docs/builder.md §445).
//
// Va en la barra del gráfico, junto a la estrategia. Antes el capital, el periodo, las comisiones y los filtros solo se veían en «Backtest de
// un valor», pero mandaban también en la Watchlist y en Risk Mgmt: un filtro olvidado cambiaba las cifras sin que nada lo dijera. Por eso el
// botón lo dice siempre, y se pone en ámbar si hay filtros encendidos. No guarda nada: usa las piezas de siempre (CondicionesSimulacion y
// FiltrosPanel) y el estado de la página. Las velas no están aquí: son la fila 15m 1h 4h D W M.
import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import CondicionesSimulacion from './CondicionesSimulacion'
import FiltrosPanel from './FiltrosPanel'
import Ayuda from './BuilderAyuda'
import { TIP_DATA } from './Tip'
import { cuentaActivos } from '../lib/filtros'
import { fmt, fmtDate } from '../lib/utils'

export function textoCondiciones({ modo, years, desde, hasta, capitalIni }) {
  const per = modo === 'range' ? `${fmtDate(desde)} – ${fmtDate(hasta)}` : `${years} ${Number(years) === 1 ? 'año' : 'años'}`
  return `${per} · ${fmt(capitalIni, 0)} €`
}
export const textoFiltros = (n) => n ? `${n} ${n === 1 ? 'filtro' : 'filtros'}` : ''

export default function BotonCondiciones({ condiciones, filtros, setFiltros, avisoFiltros = [], semanal = false, abiertosAlEntrar = false }) {
  const [abierto, setAbierto] = useState(abiertosAlEntrar), [mercado, setMercado] = useState(true), [activo, setActivo] = useState(true)
  const [pos, setPos] = useState({ top: 60, left: 8, alto: 500 }), boton = useRef(null)
  const n = cuentaActivos(filtros, 'mercado') + cuentaActivos(filtros, 'activo'), ambar = n > 0
  useEffect(() => {
    if (!abierto) return
    const f = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setAbierto(false) } }
    window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true)
  }, [abierto])
  const pulsa = () => {
    const b = boton.current?.getBoundingClientRect?.()
    if (b) setPos({ top: b.bottom + 4, left: Math.max(4, Math.min(b.left, window.innerWidth - 366)), alto: Math.max(200, window.innerHeight - b.bottom - 14) })
    setAbierto(a => !a)
  }
  const color = ambar ? '#ffd27a' : '#9ecbff', borde = ambar ? 'rgba(242,184,75,0.55)' : 'rgba(88,166,255,0.45)', fondo = ambar ? 'rgba(242,184,75,0.10)' : 'rgba(88,166,255,0.08)'
  return (<>
    <button type="button" ref={boton} onClick={pulsa} data-boton-condiciones={n} aria-expanded={abierto}
      title={`Con qué se calcula la estrategia del gráfico: periodo, capital, comisiones y filtros.${ambar ? ` Hay ${textoFiltros(n)} encendido${n === 1 ? '' : 's'}: solo se compra cuando ${n === 1 ? 'lo permite' : 'lo permiten todos'}.` : ''} Pulsa para cambiarlo.`}
      style={{ pointerEvents: 'all', display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 9px', borderRadius: 6, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
        background: fondo, border: `1px solid ${borde}`, color, fontSize: 12, fontWeight: 600, lineHeight: 1 }}>
      <span aria-hidden="true">⚙</span>{textoCondiciones(condiciones)}{ambar && <span> · {textoFiltros(n)}</span>}
    </button>
    {abierto && typeof document !== 'undefined' && createPortal(<>
      <div onClick={() => setAbierto(false)} data-cierra-condiciones="" style={{ position: 'fixed', inset: 0, zIndex: 1990 }}/>
      <div data-panel-condiciones="" style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 2000, width: 358, maxHeight: pos.alto, overflowY: 'auto',
        background: '#1b1e26', border: '1px solid #4c5263', borderRadius: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '9px 12px 0', fontSize: 14, fontWeight: 600, color: '#e2e5ec' }}>
          <span style={{ flex: 1 }}>Con qué se calcula</span>
          <button type="button" onClick={() => setAbierto(false)} title="Cerrar" style={{ background: 'transparent', border: 'none', color: '#9a9eab', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>
        <div style={{ zoom: 1.15 }}>
          <CondicionesSimulacion variant="panel" siempreAbierto {...condiciones}/>
          <div data-ayuda-filtros style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 10px 2px', fontSize: 11, color: '#c8dff5' }}>Los filtros no forman parte de la estrategia<Ayuda texto={TIP_DATA.filtrosBacktest.text} etiqueta="Cómo funcionan los filtros" zIndice={3100}/></div>
          <FiltrosPanel ambito="mercado" titulo="FILTROS DE MERCADO" filtros={filtros} setFiltros={setFiltros} forzarSemanal={semanal} open={mercado} setOpen={setMercado} variant="panel"/>
          <FiltrosPanel ambito="activo" titulo="FILTROS DEL ACTIVO" filtros={filtros} setFiltros={setFiltros} aviso={avisoFiltros} forzarSemanal={semanal} open={activo} setOpen={setActivo} variant="panel"/>
        </div>
        <div style={{ padding: '8px 12px 10px', fontSize: 12, lineHeight: 1.45, color: '#b6bac6' }}>
          Vale para todos los valores que abras. No cambia tus estrategias. Las comisiones y los filtros son los mismos que en Backtesting › Comparar.
        </div>
      </div>
    </>, document.body)}
  </>)
}

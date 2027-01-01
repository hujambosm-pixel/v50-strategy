// components/backtesting/PanelEstrategias.js — Backtesting › Comparar (§497): el botón «Estrategias», debajo de «Valores» y con su misma
// forma (BotonElegir.js): buscador, lo elegido con su color y su ×, y la lista con casillas. Con dos o más, la casilla «◈ Multicartera».
// Antes era un apartado plegable de la barra (elemento 11 del inventario).
import { useState } from 'react'
import { STRAT_COMPARE_COLORS } from '../../lib/coloresCifras'
import { coincide } from '../../lib/builder/buscar'
import BotonElegir, { FilaElegir, EtiquetaElegido, GRIS, sEnlace } from './BotonElegir'
import Tip from '../Tip'

const MULTI = '__portfolio__'
export default function PanelEstrategias({ currentStratId, mcStratSelected, setMcStratSelected, strLoading, strategies }) {
  const [busca, setBusca] = useState('')
  const nombre = (s) => s.name || `Estrategia ${strategies.indexOf(s) + 1}`
  const elegidas = mcStratSelected.filter(id => id !== MULTI), n = elegidas.length, multi = mcStratSelected.includes(MULTI)
  const nombreDe = (id) => { const s = strategies.find(x => x.id === id); return s ? nombre(s) : 'Estrategia borrada' }
  const color = (id) => STRAT_COMPARE_COLORS[mcStratSelected.indexOf(id) % STRAT_COMPARE_COLORS.length]
  const cambia = (id) => setMcStratSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const ven = strategies.filter(s => coincide(busca, nombre(s)))
  return (
    <BotonElegir clave="estrategias" rotulo="Estrategias" cuantos={n || null} texto={n ? elegidas.map(nombreDe).join(', ') + (multi ? ' + Multicartera' : '') : 'elige…'}
      title={n ? elegidas.map(nombreDe).join('\n') : 'Elige una o varias estrategias para compararlas'} busca={busca} setBusca={setBusca} pista="Busca una estrategia…" alAbrir={() => setBusca('')} onIntro={() => ven[0] && cambia(ven[0].id)}
      etiquetas={n ? elegidas.map(id => <EtiquetaElegido key={id} data-etiqueta-estrategia={id} color={color(id)} texto={nombreDe(id)} titulo={`Quitar ${nombreDe(id)}`} onQuita={() => cambia(id)}/>) : <span style={{ color: GRIS, fontSize: 12.5 }}>Nada elegido todavía.</span>}
      acciones={<>
        <span style={{ fontSize: 12, color: GRIS }}>{n} {n === 1 ? 'elegida' : 'elegidas'}</span>
        <span style={{ marginLeft: 'auto' }}/>
        {n > 0 && <button type="button" data-quita-estrategias="" onClick={() => setMcStratSelected([])} style={{ ...sEnlace, color: '#ff8fa0' }}>Quitar todo</button>}</>}>
      {n >= 2 && <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, borderBottom: '1px solid #333947', paddingBottom: 4 }}>
        <div style={{ flex: 1, minWidth: 0 }}><FilaElegir data-fila-multicartera="" estado={multi ? 'si' : null} nombre={`◈ Multicartera: las ${n} juntas`} onClick={() => cambia(MULTI)}/></div>
        <Tip id="multicartera" fontSize={12}/>
      </div>}
      {strLoading ? <div style={{ color: GRIS, padding: '10px 4px' }}>Cargando…</div>
        : !strategies.length ? <div style={{ color: GRIS, padding: '10px 4px' }}>No hay estrategias guardadas.</div>
          : !ven.length ? <div style={{ color: GRIS, padding: '10px 4px' }}>Nada con «{busca}».</div>
            : ven.map(s => { const si = mcStratSelected.includes(s.id); return <FilaElegir key={s.id} data-fila-estrategia={s.id} estado={si ? 'si' : null} color={si ? color(s.id) : null} nombre={nombre(s)} nota={s.id === currentStratId ? 'activa' : ''} onClick={() => cambia(s.id)}/> })}
    </BotonElegir>)
}

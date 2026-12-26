// components/AspectoEstrategia.js — 🎨 «Cómo se ve en el gráfico», en la lista de Estrategias (docs/builder.md §448): el color de la estrategia y
// lo que se dibuja en el gráfico grande con ella (líneas, flechas, etiquetas…). Solo dibujo: ninguna cifra cambia.
//   estrategia; onGuardar({ color?, visuals? }): promesa (solo lo que cambia); onCerrar.
import { useState, useEffect } from 'react'
import { B, C, S } from '../lib/builder/estilo'

export const MARCAS = Object.freeze([
  { k: 'lines', nombre: 'Línea de cada operación', color: 'linesColor', def: '#00e5a0', nota: 'De la compra a la venta' },
  { k: 'arrows', nombre: 'Flechas de compra', color: 'arrowsColor', def: '#00d4ff', forma: 'arrowsShape', formaDef: 'arrowUp', nota: 'En la vela en que se compra' },
  { k: 'entryLine', nombre: 'Línea del precio de compra', color: 'entryLineColor', def: '#ffffff', nota: 'A rayas, mientras dura la operación' },
  { k: 'labels', nombre: 'Etiquetas con el resultado', color: 'labelsColor', def: '#00d4ff', nota: '«#12 +3,4 %». Sin color propio: verde si gana, rojo si pierde' },
  { k: 'emaCrossUp', nombre: 'Cruce de medias al alza', color: 'emaCrossUpColor', def: '#00e5a0', forma: 'emaCrossUpShape', formaDef: 'circle', apagada: true, nota: 'Cuando la media rápida supera a la lenta' },
  { k: 'emaCrossDown', nombre: 'Cruce de medias a la baja', color: 'emaCrossDownColor', def: '#ff4d6d', forma: 'emaCrossDownShape', formaDef: 'circle', apagada: true, nota: 'Cuando la media rápida cae bajo la lenta' },
  { k: 'filterZones', nombre: 'Zonas donde un filtro no deja comprar', color: 'filterZonesColor', def: '#ff5050', nota: 'Sombreadas en el fondo' },
])
const FORMAS = [['arrowUp', 'Flecha ↑'], ['arrowDown', 'Flecha ↓'], ['circle', 'Círculo ●'], ['square', 'Cuadrado ■'], ['oblicua', 'Flecha ↗']]
const FONDO = '#080c14', COLOR = '#00d4ff'
export const leeVisuals = (v) => { try { const x = typeof v === 'string' ? JSON.parse(v || '{}') : v; return x && typeof x === 'object' ? x : {} } catch (_) { return {} } }
export const encendida = (m, v) => m.apagada ? v[m.k] === true : v[m.k] !== false

export default function AspectoEstrategia({ estrategia, onGuardar, onCerrar }) {
  const antes = leeVisuals(estrategia.visuals), colorAntes = estrategia.color || COLOR
  const [v, setV] = useState(antes), [color, setColor] = useState(colorAntes), [ocupado, setOcupado] = useState(false), [fallo, setFallo] = useState(null)
  useEffect(() => { const esc = (e) => { if (e.key === 'Escape') onCerrar() }; document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc) }, [onCerrar])
  // Solo se apunta lo que se cambia: lo demás sigue como el gráfico lo dibuja siempre.
  const pon = (k, x) => setV(p => ({ ...p, [k]: x }))
  const cambio = { ...(color !== colorAntes ? { color } : {}), ...(JSON.stringify(v) !== JSON.stringify(antes) ? { visuals: Object.keys(v).length ? JSON.stringify(v) : null } : {}) }, hay = Object.keys(cambio).length > 0
  const guarda = async () => { setOcupado(true); setFallo(null); try { await onGuardar(cambio); onCerrar() } catch (e) { setFallo(e.message); setOcupado(false) } }
  const tinta = (k, valor, alPoner, nombre) => <input type="color" data-color={k} aria-label={`Color: ${nombre}`} value={valor} onChange={e => alPoner(e.target.value)} style={{ width: 34, height: 26, padding: 2, border: `1px solid ${B.borde}`, borderRadius: 5, background: 'transparent', cursor: 'pointer' }}/>
  const linea = { display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr) 118px 38px', gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: `1px solid ${B.borde}` }
  return (
    <div data-ventana="aspecto" onMouseDown={e => { if (e.target === e.currentTarget && !ocupado) onCerrar() }} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label="Cómo se ve en el gráfico" style={{ ...S.tarjeta, width: 560, maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 18, fontFamily: B.letra, color: B.texto }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: B.titulo }}>Cómo se ve en el gráfico</div>
        <div style={{ ...S.secundario, margin: '2px 0 12px' }}>{estrategia.name}. Solo cambia el dibujo, ninguna cifra.</div>
        <div style={{ ...linea, gridTemplateColumns: 'minmax(0, 1fr) 38px' }}><span><b>Color de la estrategia</b><span style={{ ...S.apagado, display: 'block', fontSize: 12 }}>El de su curva en Backtesting y en las comparaciones</span></span>{tinta('estrategia', color, setColor, 'la estrategia')}</div>
        {MARCAS.map(m => { const on = encendida(m, v)
          return <div key={m.k} data-marca={m.k} style={linea}>
            <input type="checkbox" checked={on} aria-label={m.nombre} onChange={() => pon(m.k, !on)} style={{ width: 16, height: 16, margin: 0, accentColor: '#3d8ef5', cursor: 'pointer' }}/>
            <span style={{ opacity: on ? 1 : 0.6 }}>{m.nombre}<span style={{ ...S.apagado, display: 'block', fontSize: 12 }}>{m.nota}</span></span>
            {on && m.forma ? <select data-forma={m.k} aria-label={`Forma: ${m.nombre}`} value={v[m.forma] || m.formaDef} onChange={e => pon(m.forma, e.target.value)} style={{ ...S.boton, padding: '4px 6px', fontSize: 12 }}>{FORMAS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select> : <span/>}
            {on ? tinta(m.k, v[m.color] || m.def, x => pon(m.color, x), m.nombre) : <span/>}</div> })}
        <div style={{ ...linea, gridTemplateColumns: 'minmax(0, 1fr) 38px' }}><span>Fondo del gráfico</span>{tinta('fondo', v.chartBg || FONDO, x => pon('chartBg', x), 'fondo del gráfico')}</div>
        {fallo && <div role="alert" style={{ color: C.rojo, marginTop: 10 }}>No se ha podido guardar. {fallo}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <button type="button" data-guardar-aspecto disabled={!hay || ocupado} style={hay && !ocupado ? S.botonVerde : S.botonDesactivado} onClick={guarda}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" disabled={ocupado} style={S.boton} onClick={onCerrar}>Cancelar</button>
          <button type="button" data-de-fabrica disabled={ocupado || !Object.keys(v).length} style={{ ...S.enlace, marginLeft: 'auto', fontSize: 13, opacity: Object.keys(v).length ? 1 : 0.5 }} title="Vuelve al dibujo de siempre (el color de la estrategia no cambia)" onClick={() => setV({})}>↺ El de siempre</button>
        </div>
      </div>
    </div>
  )
}

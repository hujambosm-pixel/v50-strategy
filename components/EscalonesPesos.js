// components/EscalonesPesos.js — «Escalones de caída» de una parte Buy&Hold del plan (docs/builder.md §307; boceto bocetos/plan-escalones.html,
// pestaña 1, aceptado por Sergi el 02/12). Las piezas, cada una por separado y con cualquier símbolo: 1) qué los arma (la caída de un
// símbolo desde su máximo), 2) qué pasa en cada escalón (sus pesos, con uno o varios símbolos), 3) «Solo cuando» (opcional, una condición
// del catálogo) y, debajo, si va directo al más hondo y cuántas veces vale cada uno. La pieza 4 (cuándo se vuelve) es «2 · Volver a los
// pesos» de la parte. No calcula nada: cambia `escalones` de la parte (formato del motor, lib/planes/pesos.js §306) con onCambia(E | null).
//   b: la parte de pantalla; n: su número; valores: [{ simbolo, nombre }] (con la liquidez); Segmentos: el grupo de botones del plan.
//   §309: estrategias: las de tarjetas (filas con id, name, definition, params) para «Da el dinero a una estrategia».
import { useState } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import BuscadorValor from './BuscadorValor'
import OciosoRegla from './OciosoRegla'
import { Numero, mini } from './BuilderFila'
import { SelectorEstrategia } from './ListaEstrategias'   // §309
import { fotoDe } from '../lib/pruebaAzar'
import { validaEscalones, MAX_SIMBOLOS_PESOS } from '../lib/planes/pesos'
import { escalonesNuevos, escalonMas, rellenaEscalones, sumaEscalon, MAX_ESCALONES, HONDO_TEXTO, VECES_TEXTO, DESDE_TEXTO, CUANDO_TEXTO, AYUDA_ESCALONES } from '../lib/builder/escalonesPesos'

const ROJO = C.rojo, VERDE = C.verde
const eti = { color: B.secundario, fontSize: 13, display: 'flex', alignItems: 'center', gap: 4, margin: '8px 0 4px', fontWeight: 700 }
const boton = { ...S.boton, padding: '3px 9px', fontSize: 13 }
const papelera = (on = true) => ({ ...S.boton, padding: '2px 7px', fontSize: 12, color: on ? ROJO : B.apagado, borderColor: on ? ROJO : B.borde })
const pct = (x) => Number.isFinite(Number(x)) ? Math.round(Number(x) * 1e6) / 1e4 : x   // fracción → %
const frac = (x) => x === '' || x == null ? 0 : Math.round(Number(x) * 1e6) / 1e8                // % → fracción

export default function EscalonesPesos({ b, n, onCambia, valores = [], Segmentos, estrategias = [] }) {
  const E = b?.escalones || null
  const sinLiquidez = valores.filter(v => v.simbolo !== 'LIQUIDEZ')
  const simsPartida = (b?.pesos || []).map(p => String(p.simbolo || '').trim().toUpperCase()).filter(s => s && s !== 'LIQUIDEZ')
  const [rell, setRell] = useState(() => ({ cada: 10, puntos: 10, de: simsPartida[0] || 'SPY', a: simsPartida[1] || 'LIQUIDEZ', n: 3 }))
  if (!E) return (
    <div data-escalones="no" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button type="button" data-boton="anadir-escalones" onClick={() => onCambia(escalonesNuevos(b))} style={boton}>+ Escalones de caída</button>
      <Ayuda texto={AYUDA_ESCALONES.escalones} etiqueta="Escalones de caída"/>
    </div>
  )
  const pon = (f) => onCambia(f(E))
  const ponPaso = (k, f) => pon(x => ({ ...x, pasos: x.pasos.map((p, j) => j === k ? f(p) : p) }))
  const errores = validaEscalones({ escalones: E, volver: b?.volver })
  const elige = (valor, onCambia_, etq) => <span style={{ display: 'inline-block', minWidth: 130 }}><BuscadorValor valores={valores} valor={valor || ''} onCambia={onCambia_} etiqueta={etq} anchoNombre={70} anchoCampo="9ch"/></span>
  return (
    <div data-escalones="si" style={{ border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: 10, background: B.fondo, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <b style={{ color: B.titulo, display: 'flex', alignItems: 'center' }}>Escalones de caída<Ayuda texto={AYUDA_ESCALONES.escalones} etiqueta="Escalones de caída"/></b>
        <button type="button" data-boton="quitar-escalones" title="Quitar los escalones de esta parte" onClick={() => onCambia(null)} style={papelera()}>🗑</button>
      </div>

      <div style={eti}>1 · Qué los arma<Ayuda texto={AYUDA_ESCALONES.mide} etiqueta="Qué los arma"/></div>
      <div data-escalones-mide style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span>La caída de</span>
        {elige(E.mide?.quien, s => pon(x => ({ ...x, mide: { ...x.mide, quien: s } })), `Símbolo que mide la caída de la parte ${n}`)}
        <span>desde</span>
        <select style={mini} aria-label="Desde qué máximo" value={E.mide?.desde || 'maxHist'} onChange={e => pon(x => ({ ...x, mide: { ...x.mide, desde: e.target.value, ...(e.target.value === 'maxN' ? { n: x.mide.n || 252 } : {}) } }))}>
          {DESDE_TEXTO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        {E.mide?.desde === 'maxN' && <span>N = <Numero etiqueta="N velas" valor={E.mide.n} onCambia={v => pon(x => ({ ...x, mide: { ...x.mide, n: Number.isFinite(v) ? Math.round(v) : v } }))}/></span>}
      </div>

      <div style={eti}>2 · Qué pasa en cada escalón</div>
      {E.pasos.map((p, k) => {
        const suma = sumaEscalon(p), bien = Math.abs(suma - 100) < 1e-6, g = p.dar   // §309
        const ponDar = (f) => ponPaso(k, y => ({ ...y, dar: f(y.dar) }))
        return (
          <div key={k} data-escalon={k + 1} style={{ border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <b>Escalón {k + 1}</b><span>cuando cae</span>
              <span>−<Numero etiqueta={`Caída del escalón ${k + 1}`} valor={p.pct} onCambia={v => ponPaso(k, q => ({ ...q, pct: v }))}/> %</span>
              {!g && <span style={{ color: bien ? VERDE : ROJO, fontSize: 12 }} data-suma-escalon={suma}>{bien ? 'suman 100 % ✓' : `suman ${String(suma).replace('.', ',')} %`}</span>}
              <span style={{ flex: 1 }}/>
              <button type="button" data-boton="quitar-escalon" disabled={E.pasos.length <= 1} title={E.pasos.length <= 1 ? 'Hace falta al menos un escalón' : 'Quitar este escalón'} onClick={() => pon(x => ({ ...x, pasos: x.pasos.filter((_, j) => j !== k) }))} style={papelera(E.pasos.length > 1)}>🗑</button>
            </div>
            <div style={{ paddingLeft: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
              <Segmentos etiquetaGrupo={`Qué hace el escalón ${k + 1}, parte ${n}`} valor={g ? 'dar' : 'pesos'} opciones={[['pesos', 'Nuevos pesos'], ['dar', 'Da el dinero a una estrategia']]}
                onCambia={v => ponPaso(k, y => { if (v === 'pesos') { const z = { ...y }; delete z.dar; return z } return { ...y, dar: y.dar || { pct: 0.1, de: simsPartida[0] || 'SPY', activo: '', estrategia: null } } })}/>
              <Ayuda texto={AYUDA_ESCALONES.dar} etiqueta="Da el dinero a una estrategia"/>
            </div>
            {g && <div data-dar-escalon={k + 1} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingLeft: 10 }}>
              <span>Da el</span><span><Numero etiqueta={`% que se da a la estrategia en el escalón ${k + 1}`} valor={pct(g.pct)} onCambia={v => ponDar(d => ({ ...d, pct: frac(v) }))}/> % de la parte, que sale de</span>
              {elige(g.de, s => ponDar(d => ({ ...d, de: s })), `De dónde sale el dinero del escalón ${k + 1}`)}
              <span>, a</span>
              <span style={{ display: 'inline-block', minWidth: 170 }}><SelectorEstrategia valor={g.estrategia?.id ?? ''} estiloBoton={{ ...mini, maxWidth: 220 }}
                extra={g.estrategia && !estrategias.some(s => String(s.id) === String(g.estrategia.id)) ? { id: g.estrategia.id, name: g.estrategia.name } : null}
                estrategias={estrategias.map(s => ({ id: s.id, name: s.name }))}
                onElige={id => { const s = estrategias.find(z => String(z.id) === String(id)); if (s) ponDar(d => ({ ...d, estrategia: fotoDe(s) })) }}/></span>
              <span>en</span>
              {elige(g.activo, s => ponDar(d => ({ ...d, activo: s })), `Valor en el que opera la estrategia del escalón ${k + 1}`)}
            </div>}
            {!g && p.pesos.map((q, j) => (
              <div key={j} data-peso-escalon={j} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingLeft: 10 }}>
                {elige(q.simbolo, s => ponPaso(k, y => ({ ...y, pesos: y.pesos.map((z, i) => i === j ? { ...z, simbolo: s } : z) })), `Símbolo ${j + 1} del escalón ${k + 1}`)}
                <span><Numero etiqueta={`Peso del símbolo ${j + 1} del escalón ${k + 1}`} valor={pct(q.peso)} onCambia={v => ponPaso(k, y => ({ ...y, pesos: y.pesos.map((z, i) => i === j ? { ...z, peso: frac(v) } : z) }))}/> %</span>
                <button type="button" data-boton="quitar-peso-escalon" disabled={p.pesos.length <= 1} onClick={() => ponPaso(k, y => ({ ...y, pesos: y.pesos.filter((_, i) => i !== j) }))} style={papelera(p.pesos.length > 1)}>🗑</button>
              </div>))}
            {!g && <div style={{ paddingLeft: 10 }}>
              <button type="button" data-boton="anadir-peso-escalon" disabled={p.pesos.length >= MAX_SIMBOLOS_PESOS} onClick={() => ponPaso(k, y => ({ ...y, pesos: [...y.pesos, { simbolo: '', peso: Math.max(0, Math.round((1 - y.pesos.reduce((s, z) => s + (Number(z.peso) || 0), 0)) * 1e6) / 1e6) }] }))} style={boton}>+ símbolo</button>
            </div>}
          </div>)
      })}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" data-boton="anadir-escalon" disabled={E.pasos.length >= MAX_ESCALONES} onClick={() => onCambia(escalonMas(E))} style={boton}>+ Escalón</button>
      </div>
      <div data-rellenar style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', border: `1px dashed ${B.borde}`, borderRadius: B.radioBoton, padding: '5px 8px' }}>
        <span>Rellenar: cada</span><Numero etiqueta="Rellenar: cada %" valor={rell.cada} onCambia={v => setRell(r => ({ ...r, cada: v }))}/><span>% →</span>
        <Numero etiqueta="Rellenar: puntos" valor={rell.puntos} onCambia={v => setRell(r => ({ ...r, puntos: v }))}/><span>puntos de</span>
        {elige(rell.de, s => setRell(r => ({ ...r, de: s })), 'Rellenar: de')}<span>a</span>{elige(rell.a, s => setRell(r => ({ ...r, a: s })), 'Rellenar: a')}
        <span>·</span><Numero etiqueta="Rellenar: cuántos escalones" valor={rell.n} onCambia={v => setRell(r => ({ ...r, n: v }))}/><span>escalones</span>
        <button type="button" data-boton="rellenar" onClick={() => { const ps = rellenaEscalones(b, rell); if (ps.length) pon(x => ({ ...x, pasos: ps })) }} style={boton}>Rellenar</button>
        <Ayuda texto={AYUDA_ESCALONES.rellenar} etiqueta="Rellenar"/>
      </div>

      <div style={eti}>3 · Solo cuando (opcional)<Ayuda texto={AYUDA_ESCALONES.confirma} etiqueta="Solo cuando"/></div>
      <Segmentos etiquetaGrupo={`Solo cuando, parte ${n}`} valor={E.confirma ? 'si' : 'no'} opciones={[['no', 'Sin esperar a nada'], ['si', 'Cuando se cumpla una condición']]}
        onCambia={v => pon(x => ({ ...x, confirma: v === 'si' ? (x.confirma || { filas: [], cuando: 'pasa' }) : null }))}/>
      {E.confirma && <div data-escalones-confirma>
        <OciosoRegla regla={{ filas: E.confirma.filas || [], siNo: 'LIQUIDEZ' }} ocioso={simsPartida[1] || simsPartida[0] || 'SPY'} valores={sinLiquidez} Segmentos={Segmentos} conSiNo={false}
          onCambia={r => pon(x => ({ ...x, confirma: { ...x.confirma, filas: r.filas } }))} inicial={(E.confirma.filas || []).length ? null : { catalogo: true }}
          titulo="Al llegar a un escalón, espera a que se cumpla todo esto:" tituloCatalogo={`Añadir condición · escalones de la parte ${n}`}
          frase="Llegar al escalón lo arma; actúa a la apertura siguiente al día en que esto se cumple."/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          <span>Cuenta</span>
          <select style={mini} aria-label="Cuándo cuenta la condición" value={E.confirma.cuando || 'pasa'} onChange={e => pon(x => ({ ...x, confirma: { ...x.confirma, cuando: e.target.value } }))}>
            {CUANDO_TEXTO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          <span>Si llega a uno más hondo antes:</span>
          <Segmentos etiquetaGrupo={`Más hondo, parte ${n}`} valor={E.hondo} opciones={HONDO_TEXTO} onCambia={v => pon(x => ({ ...x, hondo: v }))}/>
        </div>
      </div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        <span>Cada escalón:</span>
        <Segmentos etiquetaGrupo={`Cada escalón, parte ${n}`} valor={E.veces} opciones={VECES_TEXTO} onCambia={v => pon(x => ({ ...x, veces: v }))}/>
        <Ayuda texto={AYUDA_ESCALONES.veces} etiqueta="Cada escalón"/>
      </div>
      <div style={{ ...S.secundario, fontSize: 12 }}>4 · Cuándo se vuelve a los pesos de partida: lo que elijas en «2 · Volver a los pesos» de esta parte (por ejemplo, «Según una condición» → un símbolo en su máximo histórico).</div>
      {errores.length > 0 && <div data-errores-escalones style={{ color: ROJO, fontSize: 12 }}>{errores.map((t, j) => <div key={j}>✕ {t}</div>)}</div>}
    </div>
  )
}

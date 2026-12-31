// components/NormasPesos.js — la sección «3 · Reglas» de una parte Buy&Hold del plan (docs/builder.md §318 y §321; bocetos
// bocetos/reglas-unicas.html y bocetos/reglas-tres-piezas.html, aceptados por Sergi el 03/12). Cada regla es una tarjeta de su color
// plegada a una frase; al abrirla, sus 3 piezas: 1 · cuándo da la señal (una lista de condiciones con «y además / o bien»), 2 · qué hace
// (con «Según lo que haya caído» = una tabla de escalones) y 3 · cuándo acaba. En la cabecera: ↑, ⧉ y 🗑 roja. Las condiciones del
// catálogo son las filas del creador de estrategias (components/BuilderFila.js); la «Condición con pasos», la del Replay
// (components/EditorConPasos.js). No calcula nada: cambia b.normas (formato del motor, lib/planes/normas.js) con onCambia(normas nuevas).
//   b: la parte de pantalla ({ pesos (en %), aportaciones, normas }); n: su número; valores: [{ simbolo, nombre }] con la liquidez;
//   estrategias: las de tarjetas (id, name, definition, params); onEjemplo(ejemplo): «Cargar un ejemplo» (la pregunta la hace el plan).
//   inicial (para las pruebas de montaje): { abiertas: [k…], ventana: { k, j } (el catálogo, para la condición j de la regla k), buscar }.
import { useState, useEffect } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import ConLimpiar from './LimpiarBusqueda'
import BuscadorValor from './BuscadorValor'
import EditorConPasos from './EditorConPasos'
import { Fila, Numero, entrada, mini } from './BuilderFila'
import { SelectorEstrategia } from './ListaEstrategias'
import { conNombres, muestraClave } from '../lib/builder/carteraPantalla'
import { fotoDe } from '../lib/fotoEstrategia'
import { nombreCond, explicacionCond } from '../lib/builder/tarjetas'
import { validaNormas, claseCond } from '../lib/planes/normas'
import { OTRO_REGLA, MAX_FILAS_REGLA, filaDePantallaRegla, filasGuardadasRegla, catalogoRegla, filaNuevaRegla, opcionesQuienRegla, erroresFilaRegla, AYUDA_REGLAS } from '../lib/builder/reglasPesos'
import { MAX_NORMAS, MAX_CONDS, MAX_PASOS_ESCALONES, CLASES_COND, vecesDe, ajustaVeces, HACE_TEXTO, HACE_ESCALON, textoCalendario, ACABA_TEXTO, CALENDARIO_TEXTO, DESDE_TEXTO, CUANDO_TEXTO, MODO_CAIDA, OP_PESO, ARMA_CUANDO,
  EJEMPLOS_NORMAS, AYUDA_NORMAS, condNueva, haceNuevo, acabaNuevo, normaNueva, ajustaEscalones, anadePaso, subeNorma, duplicaNorma, borraNorma, cambiaNorma, nombreNorma, fraseNorma } from '../lib/builder/normasPesos'
import { FRASE_REGLAS } from '../lib/builder/entraSale'

const ROJO = C.rojo, VERDE = C.verde
const COLORES = [C.amarillo, C.azul, C.verde, C.naranja, C.morado || C.azul, C.cian || C.verde, C.rojo]
const icono = (on = true, rojo = false) => ({ ...S.boton, padding: '2px 7px', fontSize: 13, lineHeight: 1.2, color: !on ? B.apagado : rojo ? ROJO : B.texto, borderColor: !on ? B.borde : rojo ? ROJO : B.borde })
const pz = { border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '6px 8px', background: B.fondo, display: 'flex', flexDirection: 'column', gap: 6 }
const caja = { border: `1px dashed ${B.borde}`, borderRadius: B.radioBoton, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 6 }
const linea = { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }
const pctDe = (x) => Number.isFinite(Number(x)) ? Math.round(Number(x) * 1e6) / 1e4 : x   // fracción → %
const fracDe = (v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e6 : v                  // % → fracción
const entero = (v) => typeof v === 'number' ? Math.round(v) : v
const sel = (etq, valor, ops, onCambia, extra = {}) => <select style={{ ...mini, maxWidth: '100%' }} aria-label={etq} value={valor ?? ''} onChange={e => onCambia(e.target.value)} {...extra}>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
const sinClave = (x, ...ks) => { const y = { ...x }; for (const k of ks) delete y[k]; return y }

export default function NormasPesos({ b, n, onCambia, valores = [], estrategias = [], onEjemplo = null, inicial = null, etiquetas = null }) {
  // §332: en la cartera, las reglas nombran las estrategias por su clave («@e1»): etiquetas = { '@e1': 'EMA20 (en AAPL)' } para enseñar su nombre.
  const muestra = etiquetas ? muestraClave(etiquetas) : null
  const ns = Array.isArray(b?.normas) ? b.normas : []
  const [abiertas, setAbiertas] = useState(() => new Set(inicial?.abiertas || []))
  // El catálogo abierto: { k, j } (añade o completa la condición j de la pieza 1 de la regla k; j = null: una condición nueva al final)
  // o { k, acaba: true } (la condición de «Cuándo acaba»).
  const [ventana, setVentana] = useState(inicial?.ventana || null)
  const [menuRegla, setMenuRegla] = useState(false)   // §492: menú propio y opaco (el del navegador se transparentaba)
  const [buscar, setBuscar] = useState(inicial?.buscar || '')
  const [otro, setOtro] = useState(null)   // 'clave:fila' de la fila que está eligiendo «Otro símbolo…»
  // §322: las opciones finas de cada condición, de cada regla y de «Cuándo acaba», plegadas tras «⚙ más opciones» (Sergi, 05/12).
  const [masAb, setMasAb] = useState(() => new Set(inicial?.mas || []))
  const toggleMas = (clave) => setMasAb(s => { const x = new Set(s); if (x.has(clave)) x.delete(clave); else x.add(clave); return x })
  // El botón y, plegado, una línea con lo que no está como viene (textos: lo cambiado, en palabras).
  const mas = (clave, textos, hijos) => {
    const ab = masAb.has(clave)
    return <>
      <div style={{ ...linea, fontSize: 12.5 }}>
        <button type="button" data-boton="mas-opciones" data-mas={clave} aria-expanded={ab} onClick={() => toggleMas(clave)} style={{ ...S.enlace, fontSize: 12.5, color: B.secundario, padding: 0 }}>⚙ más opciones {ab ? '▴' : '▾'}</button>
        {!ab && textos.length > 0 && <span data-mas-cambiado={clave} title="Opciones que no están como vienen: pulsa «⚙ más opciones» para verlas" style={{ color: C.amarillo }}>cambiado: {textos.join(' · ')}</span>}
      </div>
      {ab && hijos}
    </>
  }
  const sinLiquidez = valores.filter(v => v.simbolo !== 'LIQUIDEZ' && !String(v.simbolo).startsWith('@'))
  const simsParte = (b?.pesos || []).map(p => String(p.simbolo || '').trim().toUpperCase()).filter(s => s && s !== 'LIQUIDEZ' && !s.startsWith('@'))
  const errores = validaNormas({ normas: ns })
  const pon = (xs, abre = null) => { onCambia(xs); if (abre != null) setAbiertas(new Set([abre])) }
  const ponNorma = (k, f) => onCambia(cambiaNorma(ns, k, r => ajustaVeces(ajustaEscalones(f(r), b))))
  const cierra = () => { setVentana(null); setBuscar('') }
  useEffect(() => {
    if (!ventana) return
    const tecla = (e) => { if (e.key === 'Escape') cierra() }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [ventana])
  // La lista de condiciones de la pieza 1 y cómo se cambia una (j) o toda.
  const condsDe = (r) => r?.arma?.conds || []
  const ponConds = (k, f) => ponNorma(k, r => ({ ...r, arma: { ...r.arma, conds: f(condsDe(r)) } }))
  const ponItem = (k, j, f) => ponConds(k, cs => cs.map((c, q) => q === j ? f(c) : c))
  const ponAcabaCond = (k, f) => ponNorma(k, r => ({ ...r, acaba: { ...r.acaba, cond: f(r.acaba?.cond) } }))
  const eligeCat = (clave) => {
    const v = ventana
    if (v.acaba) ponAcabaCond(v.k, c => ({ ...c, filas: [...(c?.filas || []), filaNuevaRegla(clave, c?.filas?.[0]?.quien || simsParte[0] || 'SPY')] }))
    else {
      const fila = filaNuevaRegla(clave, simsParte[0] || 'SPY')
      if (v.j == null) ponConds(v.k, cs => [...cs, { filas: [fila], ...(cs.length ? { union: 'Y' } : {}) }])
      else ponItem(v.k, v.j, c => ({ ...c, filas: [...(c?.filas || []), { ...fila, ...(c?.filas?.length ? { union: 'Y' } : {}) }] }))
    }
    cierra()
  }
  const simbolo = (valor, onElige, etq, vs = sinLiquidez) => <span style={{ display: 'inline-block', minWidth: 120 }}><BuscadorValor valores={vs} valor={valor || ''} onCambia={onElige} etiqueta={etq} anchoNombre={0} anchoCampo={muestra && String(valor || '').startsWith('@') ? '24ch' : valor === 'LIQUIDEZ' ? '14ch' : '11ch'} muestra={muestra}/></span>
  const estrategia = (g, onElige) => (
    <span style={{ display: 'inline-block', minWidth: 160 }}><SelectorEstrategia valor={g?.id ?? ''} estiloBoton={{ ...mini, maxWidth: 220 }}
      extra={g && !estrategias.some(s => String(s.id) === String(g.id)) ? { id: g.id, name: g.name } : null}
      estrategias={estrategias.map(s => ({ id: s.id, name: s.name }))}
      onElige={id => { const s = estrategias.find(z => String(z.id) === String(id)); if (s) onElige(fotoDe(s)) }}/></span>
  )

  // Las filas del catálogo de una condición (Y / O, de quién, con qué velas, «Otro símbolo…»). set(f) cambia la condición entera.
  const filasEd = (clave, c, set, color, { masFilas, opciones }) => {
    const fs = (c?.filas || []).map(filaDePantallaRegla)
    const ponFilas = (f) => set(x => ({ ...x, filas: filasGuardadasRegla(f((x?.filas || []).map(filaDePantallaRegla))) }))
    return (
      <div data-filas-norma={clave}>
        {fs.map((f, j) => (
          <div key={j} data-fila-norma={j}>
            {j > 0 && <div style={{ marginTop: 6 }}>{sel(`Y / O antes de la fila ${j + 1}`, f.union, [['Y', 'y además'], ['O', 'o bien']], v => ponFilas(xs => xs.map((y, q) => q === j ? { ...y, union: v } : y)))}</div>}
            {f.rara ? (
              <div data-fila-rara style={{ ...linea, marginTop: 6, color: B.secundario }}>
                <span style={{ flex: 1 }}>Una condición que aquí no se puede editar.</span>
                <button type="button" style={{ ...S.enlace, color: B.apagado, fontSize: 18, lineHeight: 1 }} aria-label="Quitar esta condición" onClick={() => ponFilas(xs => xs.filter((_, q) => q !== j))}>×</button>
              </div>
            ) : (
              <Fila f={f} errores={erroresFilaRegla(f)} valores={{}} tarjeta="filtro" color={color} enVarias intervalo={f.velas === 'semanales' ? 'semanal' : 'diario'}
                quien={f.quien} opcionesDeQuien={opcionesQuienRegla(simsParte, f.quien)} ayudaQuien={AYUDA_REGLAS.quien}
                onQuien={q => { if (q === OTRO_REGLA) setOtro(`${clave}:${j}`); else { setOtro(null); ponFilas(xs => xs.map((y, p) => p === j ? { ...y, quien: q } : y)) } }}
                extra={sel('Con qué velas se mira', f.velas, [['diarias', 'velas diarias'], ['semanales', 'velas semanales']], v => ponFilas(xs => xs.map((y, p) => p === j ? { ...y, velas: v } : y)), { 'data-velas-norma': true, title: 'Con qué velas se mira esta condición (semanales: la semana ya cerrada)' })}
                onCambia={g => ponFilas(xs => xs.map((y, p) => p === j ? { ...g, quien: f.quien, velas: f.velas, union: f.union } : y))}
                onQuita={() => { setOtro(null); ponFilas(xs => xs.filter((_, p) => p !== j)) }}/>
            )}
            {otro === `${clave}:${j}` && (
              <div data-otro-simbolo style={{ ...linea, marginTop: 6 }}>
                <span style={S.secundario}>Símbolo:</span>
                <BuscadorValor valores={sinLiquidez} valor="" onCambia={s => { ponFilas(xs => xs.map((y, p) => p === j ? { ...y, quien: s } : y)); setOtro(null) }} etiqueta="Símbolo de la condición"/>
                <button type="button" style={{ ...S.enlace, fontSize: 13, color: B.secundario }} onClick={() => setOtro(null)}>Cancelar</button>
              </div>
            )}
          </div>
        ))}
        {(masFilas || opciones) && <div style={{ ...linea, marginTop: 6 }}>
          {masFilas && <button type="button" data-boton="anadir-fila-norma" disabled={fs.length >= MAX_FILAS_REGLA} title={fs.length >= MAX_FILAS_REGLA ? `Como mucho ${MAX_FILAS_REGLA} condiciones` : fs.length ? 'Otra condición del catálogo' : 'Elegir la condición en el catálogo'}
            style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }} onClick={masFilas}>{fs.length ? '+ condición' : 'Elegir la condición…'}</button>}
          {opciones}
        </div>}
      </div>
    )
  }
  // Los campos de una condición de cualquier clase (sin el selector de clase). set(f) la cambia; masFilas: abre el catálogo.
  const campos = (clave, c, set, color, etq, masFilas, opcionesFilas = null) => {
    const kc = claseCond(c)
    return <>
      {kc !== 'filas' && kc !== 'conPasos' && <div style={linea}>
        {kc === 'caida' && <>
          {simbolo(c.caida.quien, s => set(x => ({ ...x, caida: { ...x.caida, quien: s } })), `Símbolo que cae (${etq})`)}
          {c.caida.modo && sel(`Ha caído o está ahora (${etq})`, c.caida.modo, MODO_CAIDA, v => set(x => ({ ...x, caida: { ...x.caida, modo: v } })), { 'data-modo-caida': c.caida.modo })}
          {!c.caida.modo && <span>cae</span>}
          <span>un</span><Numero etiqueta={`Caída en % (${etq})`} valor={c.caida.pct} onCambia={v => set(x => ({ ...x, caida: { ...x.caida, pct: v } }))}/><span>% desde</span>
          {sel(`Desde qué máximo (${etq})`, c.caida.desde, DESDE_TEXTO, v => set(x => ({ ...x, caida: { ...x.caida, desde: v, ...(v === 'maxN' ? { n: x.caida.n || 252 } : {}) } })))}
          {c.caida.desde === 'maxN' && <span>N = <Numero etiqueta={`N velas (${etq})`} valor={c.caida.n} onCambia={v => set(x => ({ ...x, caida: { ...x.caida, n: entero(v) } }))}/></span>}
          {c.caida.modo && <Ayuda texto={AYUDA_NORMAS.modoCaida} etiqueta="Ha caído o está ahora"/>}
        </>}
        {kc === 'peso' && <>
          {simbolo(c.peso.simbolo, s => set(x => ({ ...x, peso: { ...x.peso, simbolo: s } })), `Símbolo cuyo peso se mira (${etq})`, valores)}
          {sel(`Más o menos (${etq})`, c.peso.op, OP_PESO, v => set(x => ({ ...x, peso: { ...x.peso, op: v } })))}
          <Numero etiqueta={`Peso en % (${etq})`} valor={c.peso.pct} onCambia={v => set(x => ({ ...x, peso: { ...x.peso, pct: v } }))}/><span>% de la parte</span>
          <Ayuda texto={AYUDA_NORMAS.peso} etiqueta="El peso de un símbolo"/>
        </>}
        {kc === 'caidaPlan' && <><span>tu plan está un</span><Numero etiqueta={`Caída del plan en % (${etq})`} valor={c.caidaPlan} onCambia={v => set(x => ({ ...x, caidaPlan: v }))}/><span>% o más por debajo de su máximo</span>
          <Ayuda texto={AYUDA_NORMAS.caidaPlan} etiqueta="El plan cae"/></>}
        {kc === 'calendario' && sel(`Qué periodo (${etq})`, c.calendario, CALENDARIO_TEXTO.map(([v]) => [v, textoCalendario(v)]), v => set(x => ({ ...x, calendario: v })))}
        {kc === 'separa' && <><span>más de</span><Numero etiqueta={`Puntos (${etq})`} valor={c.separa} onCambia={v => set(x => ({ ...x, separa: v }))}/><span>puntos</span><Ayuda texto={AYUDA_SEPARA} etiqueta="Un peso se separa"/></>}
        {kc === 'senal' && <>{estrategia(c.senal.estrategia, e => set(x => ({ ...x, senal: { ...x.senal, estrategia: e } })))}<span>en</span>
          {simbolo(c.senal.activo, s => set(x => ({ ...x, senal: { ...x.senal, activo: s } })), `Valor de la señal (${etq})`)}</>}
      </div>}
      {kc === 'filas' && filasEd(clave, c, set, color, { masFilas, opciones: opcionesFilas })}
      {kc === 'conPasos' && <div data-con-pasos-norma style={{ fontSize: 13 }}><EditorConPasos simbolo={simsParte[0] || 'SPY'} def={c.conPasos} onCambia={d => set(x => ({ ...x, conPasos: d }))}/></div>}
    </>
  }

  // 1 · Cuándo da la señal: la lista de condiciones.
  const senal = (k, r, color) => {
    const cs = condsDe(r)
    const item = (c, j) => {
      const kc = claseCond(c), etq = `condición ${j + 1} de la ${nombreNorma(ns, k).toLowerCase()}`, set = (f) => ponItem(k, j, f)
      const cambiado = [c.cuando === 'pasa' && 'solo el día en que pasa a cumplirse', c.no && 'NO se cumple', c.ultimas > 1 && `en las últimas ${c.ultimas} velas`].filter(Boolean)
      const opciones = <span data-opciones-item style={{ ...linea, fontSize: 13 }}>
        {sel(`Cuándo cuenta la ${etq}`, c.cuando === 'pasa' ? 'pasa' : 'esta', [['esta', 'cualquier día que se cumpla'], ['pasa', 'solo el día en que pasa a cumplirse']], v => set(x => v === 'pasa' ? { ...x, cuando: 'pasa' } : sinClave(x, 'cuando')), { 'data-cuando-item': true })}
        {sel(`Se cumple o no (${etq})`, c.no ? 'no' : 'si', [['si', 'se cumple'], ['no', 'NO se cumple']], v => set(x => v === 'no' ? { ...x, no: true } : sinClave(x, 'no')), { 'data-no-item': true })}
        <span>en las últimas</span><Numero etiqueta={`En las últimas N velas (${etq}; vacío = solo hoy)`} valor={c.ultimas || ''} onCambia={v => set(x => { const m = entero(v); return typeof m === 'number' && m > 1 ? { ...x, ultimas: m } : sinClave(x, 'ultimas') })}/><span>velas</span>
        <Ayuda texto={AYUDA_NORMAS.opciones} etiqueta="Cuándo cuenta una condición"/>
      </span>
      return (
        <div key={j} data-item-norma={j}>
          {j > 0 && <div style={{ margin: '2px 0 6px' }}>{sel(`Y / O antes de la ${etq}`, c.union === 'O' ? 'O' : 'Y', [['Y', 'y además'], ['O', 'o bien']], v => set(x => ({ ...x, union: v })), { 'data-union-item': j })}</div>}
          <div data-cond-norma={`${k}-arma-${j}`} data-clase={kc || ''} style={caja}>
            <div style={linea}>
              {sel(`Qué condición es la ${etq}`, kc || 'filas', CLASES_COND.lista, v => { set(x => ({ ...condNueva(v, b, estrategias, 'lista'), ...(x.union ? { union: x.union } : {}) })); if (v === 'filas') setVentana({ k, j }) }, { 'data-clase-item': j })}
              <span style={{ flex: 1 }}/>
              <button type="button" data-boton="quitar-item-norma" disabled={cs.length <= 1} title={cs.length <= 1 ? 'La señal necesita al menos una condición' : 'Quitar esta condición'} aria-label={`Quitar la ${etq}`}
                onClick={() => ponConds(k, xs => xs.filter((_, q) => q !== j).map((x, q) => q === 0 ? sinClave(x, 'union') : x))} style={icono(cs.length > 1, true)}>🗑</button>
            </div>
            {/* §322: una condición = una fila; la 2.ª va con «+ Añadir condición ▾». Si aún no tiene fila, «Elegir la condición…». */}
            {campos(`${k}-${j}`, c, set, color, etq, kc === 'filas' && !(c.filas || []).length ? () => setVentana({ k, j }) : null, null)}
            {mas(`${k}-${j}`, cambiado, opciones)}
          </div>
        </div>
      )
    }
    return <>
      {cs.map(item)}
      <div style={linea}>
        <select data-anadir-item-norma style={{ ...S.boton, padding: '3px 9px', fontSize: 13, width: 'auto' }} aria-label="Añadir una condición a la señal" value="" disabled={cs.length >= MAX_CONDS}
          onChange={e => { const v = e.target.value; if (!v) return; if (v === 'filas') setVentana({ k, j: null }); else ponConds(k, xs => [...xs, { ...condNueva(v, b, estrategias, 'lista'), ...(xs.length ? { union: 'Y' } : {}) }]) }}>
          <option value="">{cs.length >= MAX_CONDS ? `Como mucho ${MAX_CONDS} condiciones` : '+ Añadir condición ▾'}</option>
          {CLASES_COND.lista.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </div>
      <div style={linea}><span>Cuántas veces:</span>
        {sel('Cuántas veces', r.arma?.veces || 'cada', vecesDe(r), v => ponNorma(k, x => ({ ...x, arma: { ...x.arma, veces: v } })), { 'data-veces-norma': true })}
        <Ayuda texto={AYUDA_VECES} etiqueta="Cuántas veces"/>
      </div>
      {mas(`${k}-regla`, [r.arma?.cuando === 'esta' && 'se arma cualquier día que se cumpla', r.soloLibre && 'solo si no hay otra regla en curso'].filter(Boolean), <>
        <div style={{ ...linea, fontSize: 13 }}><span>Se arma</span>
          {sel('Cuándo se arma', r.arma?.cuando === 'esta' ? 'esta' : 'pasa', ARMA_CUANDO, v => ponNorma(k, x => ({ ...x, arma: v === 'esta' ? { ...x.arma, cuando: 'esta' } : sinClave(x.arma, 'cuando') })), { 'data-arma-cuando': true })}
        </div>
        <label style={{ ...linea, fontSize: 13, cursor: 'pointer', flexDirection: 'row' }}>
          <input type="checkbox" data-solo-libre checked={!!r.soloLibre} onChange={e => ponNorma(k, x => e.target.checked ? { ...x, soloLibre: true } : sinClave(x, 'soloLibre'))} style={{ width: 'auto', margin: 0 }}/>
          <span>Solo si no hay otra regla en curso</span><Ayuda texto={AYUDA_NORMAS.soloLibre} etiqueta="Solo si no hay otra regla en curso"/>
        </label>
      </>)}
    </>
  }
  // §491 · «Ajustar según la volatilidad». Al poner el apalancado, el tope pasa a lo que multiplica; al quitarlo, a ×1 (se puede cambiar).
  const volEd = (h, setH, etq) => {
    const ns_ = h.normales || [], suma = ns_.reduce((t, p) => t + (Number(p.peso) || 0), 0), ap = h.apalancado, bien = Math.abs(suma - 1) < 1e-9
    const ponN = (j, f) => setH(x => ({ ...x, normales: x.normales.map((y, q) => q === j ? f(y) : y) }))
    return <div data-volatilidad-norma style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={linea}><span>Ajusta el</span><Numero etiqueta={`% de la cartera que se ajusta (${etq})`} valor={pctDe(h.pct)} onCambia={v => setH(x => ({ ...x, pct: fracDe(v) }))}/><span>% de la cartera</span>
        <Ayuda texto={AYUDA_NORMAS.volatilidad} etiqueta="Ajustar según la volatilidad"/>{h.pct < 1 && <span style={S.apagado}>el resto vuelve a sus pesos de partida</span>}</div>
      <div style={linea}><span>Volatilidad objetivo</span><Numero etiqueta={`Volatilidad objetivo en % (${etq})`} valor={h.objetivo} onCambia={v => setH(x => ({ ...x, objetivo: v }))}/><span>%, medida en</span>
        {simbolo(h.mira, s => setH(x => ({ ...x, mira: s })), `Símbolo cuya volatilidad se mide (${etq})`)}<span>con</span><Numero etiqueta={`Velas de la volatilidad (${etq})`} valor={h.velas} onCambia={v => setH(x => ({ ...x, velas: entero(v) }))}/><span>velas</span></div>
      <div style={caja}>
        <span style={S.secundario}>Activos normales</span>
        {ns_.map((p, j) => <div key={j} data-normal-vol={j} style={linea}>
          {simbolo(p.simbolo, s => ponN(j, y => ({ ...y, simbolo: s })), `Activo normal ${j + 1} (${etq})`)}
          {ns_.length > 1 && <><span><Numero etiqueta={`Peso del activo normal ${j + 1} (${etq})`} valor={pctDe(p.peso)} onCambia={v => ponN(j, y => ({ ...y, peso: fracDe(v) }))}/> %</span>
            <button type="button" data-boton="quitar-normal-vol" title="Quitar este activo" aria-label={`Quitar el activo normal ${j + 1}`} onClick={() => setH(x => { const y = x.normales.filter((_, q) => q !== j); return { ...x, normales: y.length === 1 ? [{ ...y[0], peso: 1 }] : y } })} style={icono(true, true)}>🗑</button></>}
        </div>)}
        <div style={linea}><button type="button" data-boton="anadir-normal-vol" disabled={ns_.length >= 10} onClick={() => setH(x => ({ ...x, normales: x.normales.length === 1 ? [{ ...x.normales[0], peso: 0.5 }, { simbolo: '', peso: 0.5 }] : [...x.normales, { simbolo: '', peso: Math.max(0, Math.round((1 - suma) * 1e6) / 1e6) }] }))} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>+ activo</button>
          {ns_.length > 1 && <span style={{ color: bien ? VERDE : ROJO, fontSize: 13 }}>{bien ? 'Suman 100 % ✓' : `✕ Suman ${String(pctDe(suma)).replace('.', ',')} %`}</span>}</div>
      </div>
      <div style={linea}>{sel(`Con apalancado o sin él (${etq})`, ap ? 'si' : 'no', [['no', 'Sin activo apalancado'], ['si', 'Con activo apalancado']], v => setH(x => ({ ...x, apalancado: v === 'si' ? { simbolo: '', veces: 2 } : null, tope: v === 'si' ? 2 : 1 })), { 'data-apalancado-vol': true })}
        {ap && <>{simbolo(ap.simbolo, s => setH(x => ({ ...x, apalancado: { ...x.apalancado, simbolo: s } })), `Activo apalancado (${etq})`)}<span>que multiplica por</span><Numero etiqueta={`Por cuánto multiplica el apalancado (${etq})`} valor={ap.veces} onCambia={v => setH(x => ({ ...x, apalancado: { ...x.apalancado, veces: v } }))}/></>}</div>
      <div style={linea}><span>Tope del multiplicador ×</span><Numero etiqueta={`Tope del multiplicador (${etq})`} valor={h.tope} onCambia={v => setH(x => ({ ...x, tope: v }))}/><Ayuda texto={AYUDA_NORMAS.topeVol} etiqueta="Tope del multiplicador"/>
        <span>· Lo que sobra va a</span>{simbolo(h.sobra, s => setH(x => ({ ...x, sobra: s })), `A dónde va lo que sobra (${etq})`, valores.filter(v => !String(v.simbolo).startsWith('@')))}</div>
      <div style={linea}><span>Solo si el multiplicador se aparta más de</span><Numero etiqueta={`Margen del multiplicador (${etq}; vacío = siempre)`} valor={h.margen ?? ''} onCambia={v => setH(x => typeof v === 'number' && v > 0 ? { ...x, margen: v } : sinClave(x, 'margen', 'alAnio'))}/><Ayuda texto={AYUDA_NORMAS.margenVol} etiqueta="Margen"/>
        {h.margen > 0 && <label style={{ ...linea, fontSize: 13, cursor: 'pointer', flexDirection: 'row' }}><input type="checkbox" data-al-anio checked={!!h.alAnio} onChange={e => setH(x => e.target.checked ? { ...x, alAnio: true } : sinClave(x, 'alAnio'))} style={{ width: 'auto', margin: 0 }}/><span>y siempre al empezar el año</span></label>}</div>
    </div>
  }
  // Los campos de un «qué hace» (h) con su setter; ops: los tipos que se pueden elegir.
  const haceEd = (h, setH, etq, ops, onTipo) => {
    const ps = h.tipo === 'pesos' ? (h.pesos || []) : [], suma = ps.reduce((t, p) => t + (Number(p.peso) || 0), 0)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>{sel(etq, h.tipo || '', h.tipo ? ops : [['', 'Elige qué hace ▾'], ...ops], v => { if (v) onTipo(v) }, { 'data-hace-norma': h.tipo || '' })}</div>   {/* §338: en blanco hasta que lo elige */}
        {h.tipo === 'pesos' && <>
          {ps.map((p, j) => (
            <div key={j} data-peso-norma={j} style={linea}>
              {simbolo(p.simbolo, s => setH(x => ({ ...x, pesos: x.pesos.map((y, q) => q === j ? { ...y, simbolo: s } : y) })), `Activo ${j + 1} (${etq})`, valores)}
              <span><Numero etiqueta={`Peso del activo ${j + 1} (${etq})`} valor={pctDe(p.peso)} onCambia={v => setH(x => ({ ...x, pesos: x.pesos.map((y, q) => q === j ? { ...y, peso: fracDe(v) } : y) }))}/> %</span>
              <button type="button" data-boton="quitar-peso-norma" disabled={ps.length <= 1} title="Quitar este activo" onClick={() => setH(x => ({ ...x, pesos: x.pesos.filter((_, q) => q !== j) }))} style={icono(ps.length > 1, true)}>🗑</button>
            </div>))}
          <div style={linea}>
            <button type="button" data-boton="anadir-peso-norma" disabled={ps.length >= 10} onClick={() => setH(x => ({ ...x, pesos: [...(x.pesos || []), { simbolo: '', peso: Math.max(0, Math.round((1 - suma) * 1e6) / 1e6) }] }))} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>+ símbolo</button>
            <span data-suma-norma={pctDe(suma)} style={{ color: Math.abs(suma - 1) < 1e-9 ? VERDE : ROJO, fontSize: 13 }}>{Math.abs(suma - 1) < 1e-9 ? 'Suman 100 % ✓' : `✕ Suman ${String(pctDe(suma)).replace('.', ',')} %`}</span>
          </div>
        </>}
        {h.tipo === 'volatilidad' && volEd(h, setH, etq)}
        {h.tipo === 'mover' && <div data-mover-norma style={linea}>
          <span>mover</span><Numero etiqueta={`% que se mueve (${etq})`} valor={h.pct} onCambia={v => setH(x => ({ ...x, pct: v }))}/><span>%</span>
          {sel(`De qué se cuenta el % (${etq})`, h.sobre || 'parte', [['parte', 'de toda la parte, desde'], ['simbolo', 'de lo que hay en']], v => setH(x => ({ ...x, sobre: v })))}
          {simbolo(h.de, s => setH(x => ({ ...x, de: s })), `De dónde sale el dinero (${etq})`, valores)}<span>a</span>{simbolo(h.a, s => setH(x => ({ ...x, a: s })), `A dónde va el dinero (${etq})`, valores)}
        </div>}
        {h.tipo === 'vender' && <div data-vender-norma style={linea}>
          <span>vender todo</span>{simbolo(h.de, s => setH(x => ({ ...x, de: s })), `Qué se vende (${etq})`)}
          {sel(`A dónde va lo vendido (${etq})`, h.a === undefined ? 'reparte' : 'a', [['reparte', 'y repartirlo entre los demás'], ['a', 'y pasarlo a']], v => setH(x => { const y = { ...x }; if (v === 'a') y.a = 'LIQUIDEZ'; else delete y.a; return y }))}
          {h.a !== undefined && simbolo(h.a, s => setH(x => ({ ...x, a: s })), `A dónde va lo vendido (${etq})`, valores)}
        </div>}
        {h.tipo === 'dar' && <div data-dar-norma style={linea}>
          <span>da el</span><Numero etiqueta={`% de la parte que se da a la estrategia (${etq})`} valor={pctDe(h.pct)} onCambia={v => setH(x => ({ ...x, pct: fracDe(v) }))}/><span>% de la parte, que sale de</span>
          {simbolo(h.de, s => setH(x => ({ ...x, de: s })), `De dónde sale el dinero (${etq})`)}<span>, a</span>
          {estrategia(h.estrategia, e => setH(x => ({ ...x, estrategia: e })))}<span>en</span>
          {simbolo(h.activo, s => setH(x => ({ ...x, activo: s })), `Valor en el que opera la estrategia (${etq})`)}
        </div>}
      </div>
    )
  }
  // 2 · Qué hace (con la tabla «Según lo que haya caído»).
  const hace = (k, r) => {
    const h = r.hace || {}, nom = nombreNorma(ns, k).toLowerCase()
    const onTipo = (v) => ponNorma(k, x => ({ ...x, hace: haceNuevo(v, b, estrategias), ...(v !== 'dar' && x.acaba?.tipo === 'estrVende' ? { acaba: { tipo: 'queda' } } : v === 'volatilidad' && x.acaba?.tipo === 'queda' ? { acaba: { tipo: 'momento' } } : {}) }))
    if (h.tipo !== 'escalones') return haceEd(h, (f) => ponNorma(k, x => ({ ...x, hace: f(x.hace || {}) })), `Qué hace la ${nom}`, HACE_TEXTO, onTipo)
    const ps = h.pasos || [], ponPaso = (j, f) => ponNorma(k, x => ({ ...x, hace: { ...x.hace, pasos: x.hace.pasos.map((p, q) => q === j ? f(p) : p) } }))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>{sel(`Qué hace la ${nom}`, 'escalones', HACE_TEXTO, onTipo, { 'data-hace-norma': 'escalones' })}<Ayuda texto={AYUDA_NORMAS.escalones} etiqueta="Según lo que haya caído"/></div>
        {ps.map((p, j) => (
          <div key={j} data-paso-norma={j} style={caja}>
            <div style={linea}>
              <strong style={{ color: B.titulo }}>Escalón {j + 1}</strong><span>· si ha caído un</span>
              {j === 0
                ? <span data-pct-paso0 title="El del escalón 1 es el % de la caída de «Cuándo da la señal»: cámbialo allí">{String(p.pct).replace('.', ',')}</span>
                : <Numero etiqueta={`Caída del escalón ${j + 1} en %`} valor={p.pct} onCambia={v => ponPaso(j, x => ({ ...x, pct: v }))}/>}
              <span>%{j === 0 ? ' o más' : ''}</span>
              <span style={{ flex: 1 }}/>
              <button type="button" data-boton="quitar-paso-norma" disabled={ps.length <= 1} title="Quitar este escalón" aria-label={`Quitar el escalón ${j + 1}`}
                onClick={() => ponNorma(k, x => ({ ...x, hace: { ...x.hace, pasos: x.hace.pasos.filter((_, q) => q !== j) } }))} style={icono(ps.length > 1, true)}>🗑</button>
            </div>
            {haceEd(p.hace || {}, (f) => ponPaso(j, x => ({ ...x, hace: f(x.hace || {}) })), `Qué hace el escalón ${j + 1}`, HACE_ESCALON, v => ponPaso(j, x => ({ ...x, hace: haceNuevo(v, b, estrategias) })))}
          </div>
        ))}
        <div style={linea}><button type="button" data-boton="anadir-paso-norma" disabled={ps.length >= MAX_PASOS_ESCALONES} onClick={() => ponNorma(k, x => anadePaso(x, b))} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}
          title="Copia el último con un 10 % más de caída y 10 puntos más del símbolo que sube">+ Añadir escalón</button></div>
      </div>
    )
  }
  // 3 · Cuándo acaba.
  const acaba = (k, r, color) => {
    const a = r.acaba || {}, ponA = (f) => ponNorma(k, x => ({ ...x, acaba: f(x.acaba || {}) }))
    const ops = ACABA_TEXTO.filter(([v]) => v !== 'estrVende' || r.hace?.tipo === 'dar')
    const min = a.minVelas ? 'velas' : 'meses', minN = a.minVelas || a.minMeses || ''
    const c = a.cond, kc = claseCond(c), etq = `cuándo vuelve la ${nombreNorma(ns, k).toLowerCase()}`
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>
          {sel(`Cuándo acaba la ${nombreNorma(ns, k).toLowerCase()}`, a.tipo || 'momento', ops, v => ponNorma(k, x => ({ ...x, acaba: acabaNuevo(v, x, b) })), { 'data-acaba-norma': a.tipo })}
          {a.tipo === 'meses' && <><Numero etiqueta="Meses" valor={a.meses} onCambia={v => ponA(x => ({ ...x, meses: entero(v) }))}/><span>meses</span></>}
          {(a.tipo === 'cond' || a.tipo === 'meses') && sel('A qué pesos vuelve', a.a || 'partida', [['partida', '→ a los pesos de partida'], ['antes', '→ a los que había antes']], v => ponA(x => ({ ...x, a: v })))}
        </div>
        {a.tipo === 'cond' && <>
          <div data-cond-norma={`${k}-acaba`} data-clase={kc || ''} style={caja}>
            <div style={linea}>{sel(`Qué condición (${etq})`, kc || 'filas', CLASES_COND.acaba, v => { ponAcabaCond(k, () => condNueva(v, b, estrategias, 'acaba')); if (v === 'filas') setVentana({ k, acaba: true }) }, { 'data-clase-norma': 'acaba' })}</div>
            {campos(`${k}-acaba`, c, (f) => ponAcabaCond(k, f), color, etq, () => setVentana({ k, acaba: true }), null)}
          </div>
          {mas(`${k}-acaba`, [kc === 'filas' && c.no && 'cuando NO se cumple', kc === 'filas' && (c.cuando || 'pasa') === 'pasa' && 'solo el día en que pasa a cumplirse', minN && `no antes de ${minN} ${min}`].filter(Boolean), <>
            {kc === 'filas' && c.filas?.length > 0 && <div style={{ ...linea, fontSize: 13 }}>
              {sel('Se cumple o no', c.no ? 'no' : 'si', [['si', 'cuando se cumple'], ['no', 'cuando NO se cumple']], v => ponAcabaCond(k, x => v === 'no' ? { ...x, no: true } : sinClave(x, 'no')), { 'data-no-norma': true })}
              {sel('Cuándo cuenta', c.cuando || 'pasa', CUANDO_TEXTO, v => ponAcabaCond(k, x => ({ ...x, cuando: v })), { 'data-cuando-norma': true })}
            </div>}
            <div data-no-antes style={{ ...linea, fontSize: 13 }}>
              <span>pero no antes de</span>
              <Numero etiqueta="No antes de" valor={minN} onCambia={v => ponA(x => { const y = sinClave(x, 'minMeses', 'minVelas'), m = entero(v); if (typeof m === 'number' && m > 0) y[min === 'velas' ? 'minVelas' : 'minMeses'] = m; return y })}/>
              {sel('Meses o velas', min, [['meses', 'meses'], ['velas', 'velas']], v => ponA(x => { const y = sinClave(x, 'minMeses', 'minVelas'), m = x.minMeses || x.minVelas; if (m) y[v === 'velas' ? 'minVelas' : 'minMeses'] = m; return y }))}
              <span style={S.apagado}>(vacío = sin mínimo)</span>
            </div>
          </>)}
        </>}
      </div>
    )
  }
  const pieza = (num, titulo, ayuda, hijos) => (
    <div data-pieza-norma={num} style={pz}>
      <div style={{ ...linea, color: B.titulo, fontWeight: 700, fontSize: 13 }}>
        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 18, height: 18, borderRadius: 9, background: B.borde, color: B.titulo, fontSize: 11 }}>{num}</span>
        {titulo}<Ayuda texto={ayuda} etiqueta={titulo}/>
      </div>
      {hijos}
    </div>
  )

  const busqueda = catalogoRegla(buscar)
  const condCat = (id) => (
    <div key={id} data-cond-cat={id} style={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
      <button type="button" onClick={() => eligeCat(id)} title="Añadir esta condición" style={{ ...S.enlace, color: B.texto, padding: '5px 8px', borderRadius: 5, flex: '1 1 auto', minWidth: 0 }}>{nombreCond(id)}</button>
      <Ayuda texto={explicacionCond(id)} etiqueta={nombreCond(id)} zIndice={3100}/>
    </div>
  )
  return (
    <div data-normas={ns.length} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {!ns.length && <div style={S.apagado}>Sin reglas: la parte compra sus pesos el primer día y los mantiene hasta el final.</div>}
      {ns.length > 0 && <div data-como-actuan style={{ ...S.secundario, fontSize: 12.5 }}>⏱ {FRASE_REGLAS}</div>}
      {ns.map((r, k) => {
        const abierta = abiertas.has(k), color = COLORES[k % COLORES.length], nombre = nombreNorma(ns, k), frase = etiquetas ? conNombres(fraseNorma(ns, k), etiquetas) : fraseNorma(ns, k)
        const toggle = () => setAbiertas(s => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x })
        return (
          <div key={k} data-norma={k} style={{ border: `1px solid ${B.borde}`, borderLeft: `4px solid ${color}`, borderRadius: B.radioBoton, background: B.fondo }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px' }}>
              <button type="button" data-boton="plegar-norma" aria-expanded={abierta} onClick={toggle} title={frase} style={{ ...S.enlace, display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 auto', minWidth: 0, color: B.texto, textAlign: 'left', padding: 0 }}>
                <span aria-hidden="true" style={{ color: B.secundario }}>{abierta ? '▾' : '▸'}</span>
                <strong style={{ color, flex: 'none' }}>{nombre}</strong>
                {r.hace?.tipo === 'escalones' && <span style={{ flex: 'none', fontSize: 11, color: B.secundario, border: `1px solid ${B.borde}`, borderRadius: 8, padding: '0 6px' }}>{(r.hace.pasos || []).length} escalones</span>}
                <span data-frase-norma style={{ ...S.secundario, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{frase}</span>
              </button>
              <button type="button" data-boton="subir-norma" disabled={k === 0} title="Subir: si dos actúan el mismo día, manda la de más arriba" aria-label={`Subir la ${nombre.toLowerCase()}`} onClick={() => { const x = subeNorma(ns, k); pon(x.normas, x.nueva) }} style={icono(k > 0)}>↑</button>
              <button type="button" data-boton="duplicar-norma" disabled={ns.length >= MAX_NORMAS} title="Duplicar (una regla igual, debajo)" aria-label={`Duplicar la ${nombre.toLowerCase()}`} onClick={() => { const x = duplicaNorma(ns, k); pon(x.normas, x.nueva) }} style={icono(ns.length < MAX_NORMAS)}>⧉</button>
              <button type="button" data-boton="borrar-norma" title="Borrar la regla" aria-label={`Borrar la ${nombre.toLowerCase()}`} onClick={() => { setOtro(null); pon(borraNorma(ns, k), -1) }} style={icono(true, true)}>🗑</button>
            </div>
            {abierta && <div data-cuerpo-norma style={{ borderTop: `1px solid ${B.borde}`, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {pieza(1, 'Cuándo da la señal', AYUDA_NORMAS.arma, senal(k, r, color))}
              {pieza(2, 'Qué hace', AYUDA_NORMAS.hace, hace(k, r))}
              {pieza(3, 'Cuándo acaba', AYUDA_NORMAS.acaba, acaba(k, r, color))}
            </div>}
          </div>
        )
      })}
      <div style={linea}>
        {/* §338: «+ Añadir regla ▾» pregunta primero qué la pone en marcha; la regla nace con esa condición (la del catálogo abre el catálogo). */}
        <button type="button" data-boton="anadir-norma" aria-expanded={menuRegla} disabled={ns.length >= MAX_NORMAS} title={ns.length >= MAX_NORMAS ? `Como mucho ${MAX_NORMAS} reglas` : 'Una regla nueva, debajo de las que ya hay'}
          onClick={() => setMenuRegla(x => !x)} style={{ ...S.boton, padding: '6px 12px', fontSize: 13 }}>{ns.length >= MAX_NORMAS ? `Como mucho ${MAX_NORMAS} reglas` : `＋ Añadir regla ${menuRegla ? '▴' : '▾'}`}</button>
        {onEjemplo && <>
          <select data-ejemplo-normas style={{ ...mini, fontSize: 13 }} aria-label="Cargar un ejemplo" value="" onChange={e => { const x = EJEMPLOS_NORMAS.find(z => z.id === e.target.value); if (x) onEjemplo(x) }}>
            <option value="">Cargar un ejemplo…</option>{EJEMPLOS_NORMAS.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <Ayuda texto={AYUDA_NORMAS.ejemplos} etiqueta="Cargar un ejemplo"/>
        </>}
      </div>
      {menuRegla && ns.length < MAX_NORMAS && <div data-menu-regla role="menu" aria-label="Añadir una regla: qué la pone en marcha" onKeyDown={e => { if (e.key === 'Escape') setMenuRegla(false) }}
        style={{ background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: 6 }}>
        <div style={{ color: B.titulo, fontWeight: 600, fontSize: 13, padding: '2px 8px 4px' }}>¿Qué pone en marcha la regla?</div>
        {CLASES_COND.lista.map(([v, t]) => <button key={v} type="button" role="menuitem" data-clase-regla={v}
          onClick={() => { setMenuRegla(false); pon([...ns, normaNueva(b, v, estrategias)], ns.length); if (v === 'filas') setVentana({ k: ns.length, j: null }) }}
          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '5px 8px', background: 'transparent', border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: B.letra, fontSize: 13, color: B.texto }}>{t}</button>)}
      </div>}
      {errores.length > 0 && <div data-errores-normas style={{ color: ROJO, fontSize: 13 }}>{errores.map((e, k) => <div key={k}>✕ {e}</div>)}</div>}

      {ventana && (
        <div data-catalogo-norma role="dialog" aria-modal="true" aria-label="Añadir condición" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onMouseDown={e => { if (e.target === e.currentTarget) cierra() }}>
          <div style={{ ...S.tarjeta, padding: 20, maxWidth: 680, width: '100%', maxHeight: '86vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ color: B.titulo, fontWeight: 700, fontSize: 16 }}>Añadir condición · {nombreNorma(ns, ventana.k).toLowerCase()} de la parte {n}</div>
            <div style={{ ...S.secundario, fontSize: 13, margin: '4px 0 10px' }}>El mismo catálogo que al crear una estrategia. Después eliges de qué símbolo es, sus números y con qué velas se mira.</div>
            <ConLimpiar valor={buscar} onLimpia={() => setBuscar('')} bloque><input aria-label="Buscar condiciones" placeholder="Buscar: caída, media, RSI…" value={buscar} onChange={e => setBuscar(e.target.value)} data-buscar="catalogo-norma" style={{ ...entrada, width: '100%', boxSizing: 'border-box' }}/></ConLimpiar>
            <div style={{ overflowY: 'auto', marginTop: 10, minHeight: 0 }}>
              {!busqueda.grupos.length && !busqueda.explicacion.length && <div style={S.apagado}>Nada coincide con «{buscar}».</div>}
              {busqueda.grupos.map(g => (
                <div key={g.id} style={{ marginBottom: 10 }}>
                  <div style={{ color: B.secundario, fontSize: 11, letterSpacing: '.06em', textTransform: 'uppercase', padding: '2px 8px' }}>{g.titulo}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0 14px' }}>{g.conds.map(condCat)}</div>
                </div>
              ))}
              {buscar.trim() && busqueda.explicacion.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ color: B.secundario, fontSize: 11, letterSpacing: '.06em', textTransform: 'uppercase', padding: '2px 8px' }}>Lo mencionan en su explicación</div>
                  {busqueda.explicacion.map(x => (
                    <div key={x.clave}>{condCat(x.clave)}<div style={{ ...S.apagado, padding: '0 8px 4px' }}>{x.antes}<mark style={{ background: C.marca, color: B.titulo, borderRadius: 3, padding: '0 2px' }}>{x.palabra}</mark>{x.despues}</div></div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}><button type="button" data-respuesta="cancelar-catalogo-norma" style={S.boton} onClick={cierra}>Cancelar</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
const AYUDA_VECES = '«Cada vez que pase»: la regla vuelve a valer cada vez que la señal pasa de no cumplirse a cumplirse (ej.: TQQQ cruza su EMA 20 hacia arriba en marzo y otra vez en junio → actúa las dos veces). «Una vez por caída» (solo con «Cae un % desde su máximo»): actúa una vez y no vuelve a valer hasta que ese símbolo marca un máximo nuevo (ej.: SPY cae un 10 %, actúa; si cae un 15 % sin pasar por su máximo, no repite). «Solo una vez»: una sola vez en todo el plan.'
const AYUDA_SEPARA = 'Se cumple el día en que algún peso de la parte se separa más de esos puntos del que le toca (los de partida, o los que haya dejado otra regla). Con «Reequilibrar a los pesos que tocan» es el «volver a los pesos si alguno se separa» de antes. Ej.: 80 % SPY + 20 % TQQQ y 5 puntos: el TQQQ sube y pasa a pesar el 26 % → al día siguiente vende TQQQ y compra SPY hasta 80/20.'

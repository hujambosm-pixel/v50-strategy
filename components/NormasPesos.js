// components/NormasPesos.js — la sección «3 · Reglas» de una parte Buy&Hold del plan: las REGLAS ÚNICAS (docs/builder.md §318; boceto
// bocetos/reglas-unicas.html, forma A, elegida por Sergi el 03/12). Sustituye a «Volver a los pesos», «Reglas «si… entonces…»» y
// «Escalones». Cada regla es una tarjeta de su color plegada a una frase; al abrirla, sus 4 piezas numeradas: 1 · cuándo se arma,
// 2 · y luego espera a (opcional), 3 · qué hace, 4 · cuándo acaba. En la cabecera: ＋▾ (añadir escalón), ↑, ⧉ y 🗑 roja. Las condiciones
// del catálogo son las filas del creador de estrategias (components/BuilderFila.js), como en las reglas de antes. No calcula nada: cambia
// b.normas (formato del motor, lib/planes/normas.js) con onCambia(normas nuevas).
//   b: la parte de pantalla ({ pesos (en %), aportaciones, normas }); n: su número; valores: [{ simbolo, nombre }] con la liquidez;
//   estrategias: las de tarjetas (id, name, definition, params); onEjemplo(ejemplo): «Cargar un ejemplo» (la pregunta la hace el plan).
//   inicial (para las pruebas de montaje): { abiertas: [k…], ventana: { k, donde }, buscar }.
import { useState, useEffect } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import ConLimpiar from './LimpiarBusqueda'
import BuscadorValor from './BuscadorValor'
import { Fila, Numero, entrada, mini } from './BuilderFila'
import { SelectorEstrategia } from './ListaEstrategias'
import { fotoDe } from '../lib/pruebaAzar'
import { nombreCond, explicacionCond } from '../lib/builder/tarjetas'
import { validaNormas, claseCond } from '../lib/planes/normas'
import { OTRO_REGLA, MAX_FILAS_REGLA, filaDePantallaRegla, filasGuardadasRegla, catalogoRegla, filaNuevaRegla, opcionesQuienRegla, erroresFilaRegla, AYUDA_REGLAS } from '../lib/builder/reglasPesos'
import { MAX_NORMAS, CLASES_COND, VECES_TEXTO, HACE_TEXTO, ACABA_TEXTO, CALENDARIO_TEXTO, DESDE_TEXTO, CUANDO_TEXTO, HONDO_TEXTO, EJEMPLOS_NORMAS, AYUDA_NORMAS,
  condNueva, haceNuevo, acabaNuevo, normaNueva, anadeEscalon, subeNorma, duplicaNorma, borraNorma, cambiaNorma, cambiaHondo, nombreNorma, esPrimeraDelGrupo, fraseNorma } from '../lib/builder/normasPesos'

const ROJO = C.rojo, VERDE = C.verde
// Un color por regla (los escalones de un grupo, el de su grupo).
const COLORES = [C.amarillo, C.azul, C.verde, C.naranja, C.morado || C.azul, C.cian || C.verde, C.rojo]
const icono = (on = true, rojo = false) => ({ ...S.boton, padding: '2px 7px', fontSize: 13, lineHeight: 1.2, color: !on ? B.apagado : rojo ? ROJO : B.texto, borderColor: !on ? B.borde : rojo ? ROJO : B.borde })
const pz = { border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '6px 8px', background: B.fondo, display: 'flex', flexDirection: 'column', gap: 6 }
const linea = { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }
const pctDe = (x) => Number.isFinite(Number(x)) ? Math.round(Number(x) * 1e6) / 1e4 : x   // fracción → %
const fracDe = (v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e6 : v                  // % → fracción
const sel = (etq, valor, ops, onCambia, extra = {}) => <select style={{ ...mini, maxWidth: '100%' }} aria-label={etq} value={valor ?? ''} onChange={e => onCambia(e.target.value)} {...extra}>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>

export default function NormasPesos({ b, n, onCambia, valores = [], estrategias = [], onEjemplo = null, inicial = null }) {
  const ns = Array.isArray(b?.normas) ? b.normas : []
  const [abiertas, setAbiertas] = useState(() => new Set(inicial?.abiertas || []))
  const [ventana, setVentana] = useState(inicial?.ventana || null)   // el catálogo abierto: { k, donde: 'arma' | 'espera' | 'acaba' }
  const [buscar, setBuscar] = useState(inicial?.buscar || '')
  const [otro, setOtro] = useState(null)   // { k, donde, j }: la fila que está eligiendo «Otro símbolo…»
  const sinLiquidez = valores.filter(v => v.simbolo !== 'LIQUIDEZ')
  const simsParte = (b?.pesos || []).map(p => String(p.simbolo || '').trim().toUpperCase()).filter(s => s && s !== 'LIQUIDEZ')
  const errores = validaNormas({ normas: ns })
  const pon = (xs, abre = null) => { onCambia(xs); if (abre != null) setAbiertas(new Set([abre])) }
  const ponNorma = (k, f) => onCambia(cambiaNorma(ns, k, f))
  const cierra = () => { setVentana(null); setBuscar('') }
  useEffect(() => {
    if (!ventana) return
    const tecla = (e) => { if (e.key === 'Escape') cierra() }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [ventana])
  // La condición de una pieza y cómo se cambia.
  const condDe = (r, donde) => donde === 'arma' ? r.arma : donde === 'espera' ? r.espera : r.acaba?.cond
  // En la pieza 1, el calendario y «se separa» van siempre «cada vez» (con «una vez por caída» o «solo una vez» actuarían una sola vez).
  const armaCon = (r, c) => ({ ...c, veces: ['calendario', 'separa'].includes(claseCond(c)) ? 'cada' : (r.arma?.veces || 'cada') })
  const ponCond = (k, donde, f) => ponNorma(k, r => donde === 'arma' ? { ...r, arma: armaCon(r, f(r.arma)) } : donde === 'espera' ? { ...r, espera: f(r.espera) } : { ...r, acaba: { ...r.acaba, cond: f(r.acaba?.cond) } })
  const ponFilas = (k, donde, f) => ponCond(k, donde, c => ({ ...c, filas: filasGuardadasRegla(f((c?.filas || []).map(filaDePantallaRegla))) }))
  const eligeCat = (clave) => {
    const { k, donde } = ventana, ya = condDe(ns[k], donde)?.filas || []
    ponCond(k, donde, c => ({ ...c, filas: [...(c?.filas || []), filaNuevaRegla(clave, ya[0]?.quien || simsParte[0] || 'SPY')] }))
    cierra()
  }
  const simbolo = (valor, onElige, etq, vs = sinLiquidez) => <span style={{ display: 'inline-block', minWidth: 120 }}><BuscadorValor valores={vs} valor={valor || ''} onCambia={onElige} etiqueta={etq} anchoNombre={0} anchoCampo="11ch"/></span>
  const estrategia = (g, onElige) => (
    <span style={{ display: 'inline-block', minWidth: 160 }}><SelectorEstrategia valor={g?.id ?? ''} estiloBoton={{ ...mini, maxWidth: 220 }}
      extra={g && !estrategias.some(s => String(s.id) === String(g.id)) ? { id: g.id, name: g.name } : null}
      estrategias={estrategias.map(s => ({ id: s.id, name: s.name }))}
      onElige={id => { const s = estrategias.find(z => String(z.id) === String(id)); if (s) onElige(fotoDe(s)) }}/></span>
  )

  // Las filas del catálogo de una pieza (Y / O, de quién, con qué velas, «Otro símbolo…»).
  const filas = (k, donde, c, color) => {
    const fs = (c?.filas || []).map(filaDePantallaRegla)
    return (
      <div data-filas-norma={`${k}-${donde}`}>
        {fs.map((f, j) => (
          <div key={j} data-fila-norma={j}>
            {j > 0 && <div style={{ marginTop: 6 }}>{sel(`Y / O antes de la condición ${j + 1}`, f.union, [['Y', 'y además'], ['O', 'o bien']], v => ponFilas(k, donde, xs => xs.map((y, q) => q === j ? { ...y, union: v } : y)))}</div>}
            {f.rara ? (
              <div data-fila-rara style={{ ...linea, marginTop: 6, color: B.secundario }}>
                <span style={{ flex: 1 }}>Una condición que aquí no se puede editar.</span>
                <button type="button" style={{ ...S.enlace, color: B.apagado, fontSize: 18, lineHeight: 1 }} aria-label="Quitar esta condición" onClick={() => ponFilas(k, donde, xs => xs.filter((_, q) => q !== j))}>×</button>
              </div>
            ) : (
              <Fila f={f} errores={erroresFilaRegla(f)} valores={{}} tarjeta="filtro" color={color} enVarias intervalo={f.velas === 'semanales' ? 'semanal' : 'diario'}
                quien={f.quien} opcionesDeQuien={opcionesQuienRegla(simsParte, f.quien)} ayudaQuien={AYUDA_REGLAS.quien}
                onQuien={q => { if (q === OTRO_REGLA) setOtro({ k, donde, j }); else { setOtro(null); ponFilas(k, donde, xs => xs.map((y, p) => p === j ? { ...y, quien: q } : y)) } }}
                extra={sel('Con qué velas se mira', f.velas, [['diarias', 'velas diarias'], ['semanales', 'velas semanales']], v => ponFilas(k, donde, xs => xs.map((y, p) => p === j ? { ...y, velas: v } : y)), { 'data-velas-norma': true, title: 'Con qué velas se mira esta condición (semanales: la semana ya cerrada)' })}
                onCambia={g => ponFilas(k, donde, xs => xs.map((y, p) => p === j ? { ...g, quien: f.quien, velas: f.velas, union: f.union } : y))}
                onQuita={() => { setOtro(null); ponFilas(k, donde, xs => xs.filter((_, p) => p !== j)) }}/>
            )}
            {otro && otro.k === k && otro.donde === donde && otro.j === j && (
              <div data-otro-simbolo style={{ ...linea, marginTop: 6 }}>
                <span style={S.secundario}>Símbolo:</span>
                <BuscadorValor valores={sinLiquidez} valor="" onCambia={s => { ponFilas(k, donde, xs => xs.map((y, p) => p === j ? { ...y, quien: s } : y)); setOtro(null) }} etiqueta="Símbolo de la condición"/>
                <button type="button" style={{ ...S.enlace, fontSize: 13, color: B.secundario }} onClick={() => setOtro(null)}>Cancelar</button>
              </div>
            )}
          </div>
        ))}
        <div style={{ ...linea, marginTop: 6 }}>
          <button type="button" data-boton="anadir-condicion" disabled={fs.length >= MAX_FILAS_REGLA} title={fs.length >= MAX_FILAS_REGLA ? `Como mucho ${MAX_FILAS_REGLA} condiciones` : 'Otra condición del catálogo'}
            style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }} onClick={() => setVentana({ k, donde })}>+ condición</button>
          {fs.length > 0 && sel('Se cumple o no', c.no ? 'no' : 'si', [['si', 'cuando se cumple'], ['no', 'cuando NO se cumple']], v => ponCond(k, donde, x => { const y = { ...x }; if (v === 'no') y.no = true; else delete y.no; return y }), { 'data-no-norma': true })}
          {donde !== 'arma' && fs.length > 0 && sel('Cuándo cuenta', c.cuando || 'pasa', CUANDO_TEXTO, v => ponCond(k, donde, x => ({ ...x, cuando: v })), { 'data-cuando-norma': true })}
        </div>
      </div>
    )
  }
  // Una condición de cualquier clase (piezas 1, 2 y 4).
  const condicion = (k, donde, c, color) => {
    const kc = claseCond(c), etq = `${donde === 'arma' ? 'Cuándo se arma' : donde === 'espera' ? 'A qué espera' : 'Cuándo vuelve'} la ${nombreNorma(ns, k).toLowerCase()}`
    return (
      <div data-cond-norma={`${k}-${donde}`} data-clase={kc || ''} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>
          {sel(etq, kc || 'filas', CLASES_COND[donde], v => { ponCond(k, donde, () => condNueva(v, b, estrategias, donde)); if (v === 'filas') setVentana({ k, donde }) }, { 'data-clase-norma': donde })}
          {kc === 'caida' && <>
            {simbolo(c.caida.quien, s => ponCond(k, donde, x => ({ ...x, caida: { ...x.caida, quien: s } })), `Símbolo que cae (${etq})`)}
            <span>un</span><Numero etiqueta={`Caída en % (${etq})`} valor={c.caida.pct} onCambia={v => ponCond(k, donde, x => ({ ...x, caida: { ...x.caida, pct: v } }))}/><span>% desde</span>
            {sel(`Desde qué máximo (${etq})`, c.caida.desde, DESDE_TEXTO, v => ponCond(k, donde, x => ({ ...x, caida: { ...x.caida, desde: v, ...(v === 'maxN' ? { n: x.caida.n || 252 } : {}) } })))}
            {c.caida.desde === 'maxN' && <span>N = <Numero etiqueta={`N velas (${etq})`} valor={c.caida.n} onCambia={v => ponCond(k, donde, x => ({ ...x, caida: { ...x.caida, n: typeof v === 'number' ? Math.round(v) : v } }))}/></span>}
          </>}
          {kc === 'calendario' && sel(`Qué periodo (${etq})`, c.calendario, CALENDARIO_TEXTO.map(([v, t]) => [v, `empieza ${t}`]), v => ponCond(k, donde, x => ({ ...x, calendario: v })))}
          {kc === 'separa' && <><span>más de</span><Numero etiqueta={`Puntos (${etq})`} valor={c.separa} onCambia={v => ponCond(k, donde, x => ({ ...x, separa: v }))}/><span>puntos</span><Ayuda texto={AYUDA_SEPARA} etiqueta="Un peso se separa"/></>}
          {kc === 'senal' && <>{estrategia(c.senal.estrategia, e => ponCond(k, donde, x => ({ ...x, senal: { ...x.senal, estrategia: e } })))}<span>en</span>
            {simbolo(c.senal.activo, s => ponCond(k, donde, x => ({ ...x, senal: { ...x.senal, activo: s } })), `Valor de la señal (${etq})`)}</>}
        </div>
        {kc === 'filas' && filas(k, donde, c, color)}
      </div>
    )
  }
  // 3 · Qué hace.
  const hace = (k, r) => {
    const h = r.hace || {}, ponH = (f) => ponNorma(k, x => ({ ...x, hace: f(x.hace || {}) }))
    const ps = h.tipo === 'pesos' ? (h.pesos || []) : [], suma = ps.reduce((t, p) => t + (Number(p.peso) || 0), 0)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>{sel(`Qué hace la ${nombreNorma(ns, k).toLowerCase()}`, h.tipo || 'pesos', HACE_TEXTO, v => ponNorma(k, x => ({ ...x, hace: haceNuevo(v, b, estrategias), ...(v !== 'dar' && x.acaba?.tipo === 'estrVende' ? { acaba: { tipo: 'queda' } } : {}) })), { 'data-hace-norma': h.tipo })}</div>
        {h.tipo === 'pesos' && <>
          {ps.map((p, j) => (
            <div key={j} data-peso-norma={j} style={linea}>
              {simbolo(p.simbolo, s => ponH(x => ({ ...x, pesos: x.pesos.map((y, q) => q === j ? { ...y, simbolo: s } : y) })), `Activo ${j + 1} de la ${nombreNorma(ns, k).toLowerCase()}`, valores)}
              <span><Numero etiqueta={`Peso del activo ${j + 1}`} valor={pctDe(p.peso)} onCambia={v => ponH(x => ({ ...x, pesos: x.pesos.map((y, q) => q === j ? { ...y, peso: fracDe(v) } : y) }))}/> %</span>
              <button type="button" data-boton="quitar-peso-norma" disabled={ps.length <= 1} title="Quitar este activo" onClick={() => ponH(x => ({ ...x, pesos: x.pesos.filter((_, q) => q !== j) }))} style={icono(ps.length > 1, true)}>🗑</button>
            </div>))}
          <div style={linea}>
            <button type="button" data-boton="anadir-peso-norma" disabled={ps.length >= 10} onClick={() => ponH(x => ({ ...x, pesos: [...(x.pesos || []), { simbolo: '', peso: Math.max(0, Math.round((1 - suma) * 1e6) / 1e6) }] }))} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>+ símbolo</button>
            <span data-suma-norma={pctDe(suma)} style={{ color: Math.abs(suma - 1) < 1e-9 ? VERDE : ROJO, fontSize: 13 }}>{Math.abs(suma - 1) < 1e-9 ? 'Suman 100 % ✓' : `✕ Suman ${String(pctDe(suma)).replace('.', ',')} %`}</span>
          </div>
        </>}
        {h.tipo === 'mover' && <div data-mover-norma style={linea}>
          <span>mover</span><Numero etiqueta="% que se mueve" valor={h.pct} onCambia={v => ponH(x => ({ ...x, pct: v }))}/><span>%</span>
          {sel('De qué se cuenta el %', h.sobre || 'parte', [['parte', 'de toda la parte, desde'], ['simbolo', 'de lo que hay en']], v => ponH(x => ({ ...x, sobre: v })))}
          {simbolo(h.de, s => ponH(x => ({ ...x, de: s })), 'De dónde sale el dinero', valores)}<span>a</span>{simbolo(h.a, s => ponH(x => ({ ...x, a: s })), 'A dónde va el dinero', valores)}
        </div>}
        {h.tipo === 'vender' && <div data-vender-norma style={linea}>
          <span>vender todo</span>{simbolo(h.de, s => ponH(x => ({ ...x, de: s })), 'Qué se vende')}
          {sel('A dónde va lo vendido', h.a === undefined ? 'reparte' : 'a', [['reparte', 'y repartirlo entre los demás'], ['a', 'y pasarlo a']], v => ponH(x => { const y = { ...x }; if (v === 'a') y.a = 'LIQUIDEZ'; else delete y.a; return y }))}
          {h.a !== undefined && simbolo(h.a, s => ponH(x => ({ ...x, a: s })), 'A dónde va lo vendido', valores)}
        </div>}
        {h.tipo === 'dar' && <div data-dar-norma style={linea}>
          <span>da el</span><Numero etiqueta="% de la parte que se da a la estrategia" valor={pctDe(h.pct)} onCambia={v => ponH(x => ({ ...x, pct: fracDe(v) }))}/><span>% de la parte, que sale de</span>
          {simbolo(h.de, s => ponH(x => ({ ...x, de: s })), 'De dónde sale el dinero')}<span>, a</span>
          {estrategia(h.estrategia, e => ponH(x => ({ ...x, estrategia: e })))}<span>en</span>
          {simbolo(h.activo, s => ponH(x => ({ ...x, activo: s })), 'Valor en el que opera la estrategia')}
        </div>}
      </div>
    )
  }
  // 4 · Cuándo acaba (en un grupo, solo en el escalón 1).
  const acaba = (k, r, color) => {
    if (!esPrimeraDelGrupo(ns, k)) return <div data-acaba-grupo style={S.secundario}>La misma que el escalón 1 (cámbiala allí): vale para todos los escalones.</div>
    const a = r.acaba || {}, ponA = (f) => ponNorma(k, x => ({ ...x, acaba: f(x.acaba || {}) }))
    const ops = ACABA_TEXTO.filter(([v]) => v !== 'estrVende' || r.hace?.tipo === 'dar')
    const min = a.minVelas ? 'velas' : 'meses', minN = a.minVelas || a.minMeses || ''
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={linea}>
          {sel(`Cuándo acaba la ${nombreNorma(ns, k).toLowerCase()}`, a.tipo || 'momento', ops, v => ponNorma(k, x => ({ ...x, acaba: acabaNuevo(v, x, b) })), { 'data-acaba-norma': a.tipo })}
          {a.tipo === 'meses' && <><Numero etiqueta="Meses" valor={a.meses} onCambia={v => ponA(x => ({ ...x, meses: typeof v === 'number' ? Math.round(v) : v }))}/><span>meses</span></>}
          {(a.tipo === 'cond' || a.tipo === 'meses') && sel('A qué pesos vuelve', a.a || 'partida', [['partida', '→ a los pesos de partida'], ['antes', '→ a los que había antes']], v => ponA(x => ({ ...x, a: v })))}
        </div>
        {a.tipo === 'cond' && <>
          {condicion(k, 'acaba', a.cond, color)}
          <div data-no-antes style={linea}>
            <span>pero no antes de</span>
            <Numero etiqueta="No antes de" valor={minN} onCambia={v => ponA(x => { const y = { ...x }; delete y.minMeses; delete y.minVelas; const m = typeof v === 'number' ? Math.round(v) : 0; if (m > 0) y[min === 'velas' ? 'minVelas' : 'minMeses'] = m; return y })}/>
            {sel('Meses o velas', min, [['meses', 'meses'], ['velas', 'velas']], v => ponA(x => { const y = { ...x }, m = x.minMeses || x.minVelas; delete y.minMeses; delete y.minVelas; if (m) y[v === 'velas' ? 'minVelas' : 'minMeses'] = m; return y }))}
            <span style={S.apagado}>(vacío = sin mínimo)</span>
          </div>
        </>}
      </div>
    )
  }
  const pieza = (num, titulo, ayuda, hijos, extra = null) => (
    <div data-pieza-norma={num} style={pz}>
      <div style={{ ...linea, color: B.titulo, fontWeight: 700, fontSize: 13 }}>
        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 18, height: 18, borderRadius: 9, background: B.borde, color: B.titulo, fontSize: 11 }}>{num}</span>
        {titulo}<Ayuda texto={ayuda} etiqueta={titulo}/>{extra}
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
  // El color de cada regla: el de su grupo para los escalones.
  let ci = -1
  const colores = ns.map((r, k) => { if (!r.grupo || esPrimeraDelGrupo(ns, k)) ci++; return COLORES[ci % COLORES.length] })
  return (
    <div data-normas={ns.length} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {!ns.length && <div style={S.apagado}>Sin reglas: la parte compra sus pesos el primer día y los mantiene hasta el final.</div>}
      {ns.map((r, k) => {
        const abierta = abiertas.has(k), color = colores[k], nombre = nombreNorma(ns, k), frase = fraseNorma(ns, k)
        const toggle = () => setAbiertas(s => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x })
        return (
          <div key={k} data-norma={k} style={{ border: `1px solid ${B.borde}`, borderLeft: `4px solid ${color}`, borderRadius: B.radioBoton, background: B.fondo }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px' }}>
              <button type="button" data-boton="plegar-norma" aria-expanded={abierta} onClick={toggle} title={frase} style={{ ...S.enlace, display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 auto', minWidth: 0, color: B.texto, textAlign: 'left', padding: 0 }}>
                <span aria-hidden="true" style={{ color: B.secundario }}>{abierta ? '▾' : '▸'}</span>
                <strong style={{ color, flex: 'none' }}>{nombre}</strong>
                {r.grupo && <span style={{ flex: 'none', fontSize: 11, color: B.secundario, border: `1px solid ${B.borde}`, borderRadius: 8, padding: '0 6px' }}>escalones</span>}
                <span data-frase-norma style={{ ...S.secundario, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{frase}</span>
              </button>
              <button type="button" data-boton="anadir-escalon-norma" disabled={ns.length >= MAX_NORMAS} title={`＋ Añadir escalón: ${AYUDA_NORMAS.escalon}`} aria-label={`Añadir un escalón a la ${nombre.toLowerCase()}`} onClick={() => { const x = anadeEscalon(ns, k, b); pon(x.normas, x.nueva) }} style={icono(ns.length < MAX_NORMAS)}>＋▾</button>
              <button type="button" data-boton="subir-norma" disabled={k === 0} title="Subir: si dos actúan el mismo día, manda la de más arriba" aria-label={`Subir la ${nombre.toLowerCase()}`} onClick={() => { const x = subeNorma(ns, k); pon(x.normas, x.nueva) }} style={icono(k > 0)}>↑</button>
              <button type="button" data-boton="duplicar-norma" disabled={ns.length >= MAX_NORMAS} title="Duplicar (una regla suelta igual, debajo)" aria-label={`Duplicar la ${nombre.toLowerCase()}`} onClick={() => { const x = duplicaNorma(ns, k); pon(x.normas, x.nueva) }} style={icono(ns.length < MAX_NORMAS)}>⧉</button>
              <button type="button" data-boton="borrar-norma" title="Borrar la regla" aria-label={`Borrar la ${nombre.toLowerCase()}`} onClick={() => { setOtro(null); pon(borraNorma(ns, k), -1) }} style={icono(true, true)}>🗑</button>
            </div>
            {abierta && <div data-cuerpo-norma style={{ borderTop: `1px solid ${B.borde}`, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {pieza(1, 'Cuándo se arma', AYUDA_NORMAS.arma, <>
                {condicion(k, 'arma', r.arma, color)}
                {!['calendario', 'separa'].includes(claseCond(r.arma)) && <div style={linea}><span>Cuántas veces:</span>
                  {sel('Cuántas veces', r.arma?.veces || 'cada', VECES_TEXTO, v => ponNorma(k, x => ({ ...x, arma: { ...x.arma, veces: v } })), { 'data-veces-norma': true })}</div>}
              </>)}
              {pieza(2, 'Y luego espera a', AYUDA_NORMAS.espera, <>
                <div style={linea}>{sel('A qué espera', r.espera ? 'si' : 'no', [['no', 'Nada: actúa al momento'], ['si', 'Que además se cumpla…']], v => { ponNorma(k, x => ({ ...x, espera: v === 'si' ? condNueva('filas', b, estrategias, 'espera') : null })); if (v === 'si') setVentana({ k, donde: 'espera' }) }, { 'data-espera-norma': r.espera ? 'si' : 'no' })}</div>
                {r.espera && condicion(k, 'espera', r.espera, color)}
                {r.grupo && r.espera && esPrimeraDelGrupo(ns, k) && <div style={linea}><span>Si mientras espera llega a un escalón más hondo:</span>
                  {sel('Con uno más hondo', r.hondo || 'directo', HONDO_TEXTO, v => onCambia(cambiaHondo(ns, k, v)))}<Ayuda texto={AYUDA_NORMAS.hondo} etiqueta="Con uno más hondo"/></div>}
              </>, <span style={{ ...S.apagado, fontWeight: 400 }}>opcional</span>)}
              {pieza(3, 'Qué hace', AYUDA_NORMAS.hace, hace(k, r))}
              {pieza(4, 'Cuándo acaba', AYUDA_NORMAS.acaba, acaba(k, r, color), r.grupo ? <span style={{ ...S.apagado, fontWeight: 400 }}>la misma para todos los escalones</span> : null)}
            </div>}
          </div>
        )
      })}
      <div style={linea}>
        <button type="button" data-boton="anadir-norma" disabled={ns.length >= MAX_NORMAS} title={ns.length >= MAX_NORMAS ? `Como mucho ${MAX_NORMAS} reglas por parte` : 'Una regla nueva, debajo de las que ya hay'}
          onClick={() => pon([...ns, normaNueva(b)], ns.length)} style={{ ...S.boton, padding: '4px 10px', fontSize: 13 }}>+ Añadir regla</button>
        {onEjemplo && <>
          <select data-ejemplo-normas style={{ ...mini, fontSize: 13 }} aria-label="Cargar un ejemplo" value="" onChange={e => { const x = EJEMPLOS_NORMAS.find(z => z.id === e.target.value); if (x) onEjemplo(x) }}>
            <option value="">Cargar un ejemplo…</option>{EJEMPLOS_NORMAS.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <Ayuda texto={AYUDA_NORMAS.ejemplos} etiqueta="Cargar un ejemplo"/>
        </>}
      </div>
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
const AYUDA_SEPARA = 'Se arma el día en que algún peso de la parte se separa más de esos puntos del que le toca (los de partida, o los que haya dejado otra regla). Con «Reequilibrar a los pesos que tocan» es el «volver a los pesos si alguno se separa» de antes. Ej.: 80 % SPY + 20 % TQQQ y 5 puntos: el TQQQ sube y pasa a pesar el 26 % → al día siguiente vende TQQQ y compra SPY hasta 80/20.'

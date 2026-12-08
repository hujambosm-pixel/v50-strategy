// components/ScreenerOportunidades.js — §352: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4, parte 2; bocetos
// bocetos/asesor-entradas.html y bocetos/asesor-setups.html). Los valores son los que pasan TODOS los filtros de la vista abierta
// (y el buscador); para cada uno se pide a /api/screener-oportunidades (tandas de 10, dos a la vez) lo que dan los setups en su última
// vela cerrada (lib/screener/oportunidades.js) y se enseñan dos listas: «Han roto hoy» y «A punto (pon la orden para mañana)»,
// ordenadas por fuerza relativa y riesgo. Los quitados (riesgo de menos del 3 %) salen aparte, plegados, con su motivo (pedido por
// Sergi: que se vea qué se quita y por qué). Los resultados viven en `cache` (un Map del screener: sobrevive al cambiar de pestaña y
// se vacía tras «Actualizar precios»). Pulsar una fila abre el cajón del valor (la ficha emergente llega en la parte 3).
import { useEffect, useRef, useState } from 'react'
import { B, S, ROJO, AMARILLO } from '../lib/screener/colores'
import { B as BA } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import { LISTAS, MOTIVOS, SETUPS, ordenaOportunidades } from '../lib/screener/oportunidades'

export const TANDA_OPOR = 10, TANDAS_OPOR_A_LA_VEZ = 2
export const COLOR_SETUP = { base: AMARILLO, taza: B.enlace, pivote: '#a371f7' }
const fmt = (x, d = 2) => x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const pct = (x, d = 1) => x == null ? '—' : fmt(x * 100, d) + ' %'
const fechaCorta = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—'

const Pregunta = ({ a }) => <Ayuda etiqueta={a[0]} texto={<><b>{a[0]}</b><br/>{a[1]}{a[2] ? <><br/><span style={{ color: BA.secundario }}>Ejemplo: {a[2]}</span></> : null}</>}/>
export const AYUDA_OPORTUNIDADES = ['Oportunidades', 'La app mira cada valor que pasa TODOS los filtros de esta vista con tres setups del catálogo, en su última vela cerrada. «Han roto hoy»: la base ajustada o el asa de la taza rompen por arriba, o salta un pivote episódico (una noticia: hueco, mucho volumen y máximos de un año). «A punto (pon la orden para mañana)»: la base o la taza están formadas; si dejas una orden de compra en el techo y el stop en el suelo, entras solo si rompe. Se ordenan por fuerza relativa (de 99 a 0) y, con la misma, por menos riesgo. Riesgo = (entrada − stop) ÷ entrada. Pulsa una fila para ver el detalle del valor.', 'Caja entre 100 y 108: orden de compra en 108, stop en 100, riesgo 8 ÷ 108 = 7,4 %. Si al día siguiente abre a 109, entras a 109 y el riesgo sube a 9 ÷ 109 = 8,3 %.']
export const AYUDA_QUITADOS = ['Quitados por riesgo de menos del 3 %', 'Si el stop queda a menos de un 3 % de la entrada, casi siempre es una empresa que va a ser comprada (una OPA): el precio se queda quieto junto al de la oferta y parece una caja estrechísima, pero no va a romper. Por eso no salen en las listas; aquí los ves con su riesgo, por si alguno no lo es.', 'Una empresa recibe una oferta a 50 $ y cotiza entre 49,60 y 50,00 durante semanas: caja de 0,40 $, riesgo 0,40 ÷ 50 = 0,8 %.']
export const AYUDA_SIN_VALIDAR = 'Estos setups aún no se han probado contra el azar (2016–2025): no se sabe todavía si comprar estas rupturas gana a comprar en días al azar. Míralos con tus ojos antes de operar.'

// Lo que se ve en la columna «Detalle»: la caja, el asa y la taza, o el hueco y el volumen del pivote.
export function textoDetalle(o) {
  const vol = o.volRel != null ? ` · volumen ×${fmt(o.volRel, 1)}` : ''
  const hueco = o.hueco === true ? ' · abrió por encima' : ''
  if (o.setup === 'base') return `caja de ${o.caja?.n} velas${o.lista === 'rompe' ? hueco + vol : ''}`
  if (o.setup === 'taza') return `asa de ${o.caja?.n} velas · taza −${fmt((1 - o.taza.fondo / o.taza.borde) * 100, 0)} %${o.lista === 'rompe' ? hueco : ''}`
  return `hueco +${fmt(o.hueco * 100, 1)} %${vol}`
}

// Las filas de las listas a partir de las empresas y lo calculado: { rompe, aPunto, quitados, sinPrecios, pendientes, ultima }.
export function listasDe(empresas, cache) {
  const rompe = [], aPunto = [], quitados = [], sinPrecios = []
  let pendientes = 0, ultima = null
  for (const e of empresas) {
    const r = cache.get(e.simbolo)
    if (!r) { pendientes++; continue }
    if (r.error || !r.oportunidades) { sinPrecios.push({ simbolo: e.simbolo, error: r.error || 'sin dato' }); continue }
    if (r.ultima && (!ultima || r.ultima > ultima)) ultima = r.ultima
    for (const o of r.oportunidades) {
      const f = { ...o, simbolo: e.simbolo, nombre: e.nombre, sector: e.sector, frPct: e.t?.frPct ?? null, ultima: r.ultima }
      if (o.quitado) quitados.push(f); else (o.lista === 'rompe' ? rompe : aPunto).push(f)
    }
  }
  return { rompe: ordenaOportunidades(rompe), aPunto: ordenaOportunidades(aPunto), quitados: ordenaOportunidades(quitados), sinPrecios, pendientes, ultima }
}

export default function ScreenerOportunidades({ empresas, cache, pide, visible = true, detalle = null, onDetalle = () => {} }) {
  const [, setVuelta] = useState(0)
  const [calc, setCalc] = useState(null)   // { hechos, total } mientras se calcula
  const [parado, setParado] = useState(false)
  const [verQuitados, setVerQuitados] = useState(false)
  const paraRef = useRef(false), enCurso = useRef(new Set())
  const faltan = visible && !parado ? empresas.map(e => e.simbolo).filter(s => !cache.has(s) && !enCurso.current.has(s)) : []
  const claveFaltan = faltan.join(',')
  useEffect(() => {
    if (!faltan.length) return
    const t = setTimeout(async () => {
      const lista = faltan.filter(s => !enCurso.current.has(s) && !cache.has(s))
      if (!lista.length) return
      paraRef.current = false
      lista.forEach(s => enCurso.current.add(s))
      const tandas = []; for (let i = 0; i < lista.length; i += TANDA_OPOR) tandas.push(lista.slice(i, i + TANDA_OPOR))
      let hechos = 0
      setCalc({ hechos: 0, total: lista.length })
      const una = async (tanda) => {
        let res
        try { res = (await pide(tanda)).resultados || [] } catch (e) { res = tanda.map(simbolo => ({ simbolo, oportunidades: null, error: e?.message || 'fallo' })) }
        for (const x of res) cache.set(x.simbolo, { ultima: x.ultima || null, oportunidades: x.oportunidades || null, error: x.error || null })
        hechos += tanda.length
        setCalc(c => c ? { ...c, hechos } : c); setVuelta(v => v + 1)
      }
      let i = 0
      const hilo = async () => { while (i < tandas.length && !paraRef.current) await una(tandas[i++]) }
      await Promise.all(Array.from({ length: TANDAS_OPOR_A_LA_VEZ }, hilo))
      lista.forEach(s => enCurso.current.delete(s))
      setCalc(null); setVuelta(v => v + 1)
    }, 300)
    return () => clearTimeout(t)
  }, [claveFaltan])
  const parar = () => { paraRef.current = true; setParado(true) }
  const seguir = () => { paraRef.current = false; setParado(false) }

  const L = listasDe(empresas, cache)
  const cel = { padding: '5px 8px', borderBottom: `1px solid ${B.borde}`, whiteSpace: 'nowrap', textAlign: 'right' }
  const cab = { ...cel, position: 'sticky', top: 0, background: B.cabecera, color: B.titulo, fontWeight: 600, zIndex: 1 }
  const tabla = (filas, tipo) => (
    <table data-tabla data-lista-opor={tipo} style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
      <thead><tr>
        {[['Valor', 'left'], ['Setup', 'left'], ['Fuerza rel.', 'right', 'Fuerza relativa en percentil (99 = de las que más suben)'],
          [tipo === 'rompe' ? 'Entrada' : 'Orden de compra', 'right', tipo === 'rompe' ? 'El precio al que habrías entrado hoy' : 'Deja una orden de compra en este precio (el techo): entras solo si lo supera'],
          ['Stop', 'right'], ['Riesgo', 'right', '(entrada − stop) ÷ entrada'], ['Detalle', 'left'], ['Sector', 'left']].map(([t, al, tip]) =>
          <th key={t} title={tip} style={{ ...cab, textAlign: al }}>{t}</th>)}
      </tr></thead>
      <tbody>
        {filas.map(o => (
          <tr key={o.simbolo + o.setup + o.lista} data-fila={o.simbolo} data-setup={o.setup} onClick={() => onDetalle(o.simbolo)} title="Pulsa para ver el detalle"
            style={{ cursor: 'pointer', background: detalle === o.simbolo ? B.sel : undefined }}>
            <td style={{ ...cel, textAlign: 'left' }}><b style={{ color: B.enlace }}>{o.simbolo}</b> <span style={{ color: B.secundario }}>{o.nombre}</span></td>
            <td style={{ ...cel, textAlign: 'left', color: COLOR_SETUP[o.setup] }}>● {SETUPS[o.setup]}</td>
            <td data-celda="fr" style={cel}>{o.frPct == null ? '—' : fmt(o.frPct, 0)}</td>
            <td data-celda="entrada" style={{ ...cel, color: B.titulo, fontWeight: 600 }}>{fmt(o.entrada)}</td>
            <td data-celda="stop" style={{ ...cel, color: ROJO }}>{fmt(o.stop)}</td>
            <td data-celda="riesgo" style={cel}>{pct(o.riesgo)}</td>
            <td style={{ ...cel, textAlign: 'left', color: B.secundario }}>{textoDetalle(o)}</td>
            <td style={{ ...cel, textAlign: 'left', color: B.secundario }}>{o.sector || '—'}</td>
          </tr>))}
        {!filas.length && <tr><td colSpan={8} style={{ ...cel, textAlign: 'center', color: B.secundario, padding: 14 }}>
          {L.pendientes ? 'Calculando…' : tipo === 'rompe' ? 'Ningún valor de esta vista ha roto en su última vela.' : 'Ningún valor de esta vista tiene ahora una base o una taza formada.'}</td></tr>}
      </tbody>
    </table>)
  const titulo = (txt, n, extra) => <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 12px 6px', fontSize: 14 }}><b style={{ color: B.titulo }}>{txt} ({n})</b>{extra}</div>

  return (
    <div data-oportunidades>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '8px 12px', fontSize: 13, color: B.secundario }}>
        <span data-opor-estado>
          {calc ? `Calculando ${calc.hechos} de ${calc.total}…` : L.pendientes ? `${L.pendientes} sin calcular` : `Mirados ${empresas.length - L.sinPrecios.length} valores de la vista`}
          {L.ultima ? ` · última vela del ${fechaCorta(L.ultima)}` : ''}</span>
        {calc && <button data-opor-parar onClick={parar} style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Parar</button>}
        {!calc && parado && L.pendientes > 0 && <button data-opor-seguir onClick={seguir} style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Seguir</button>}
        {L.sinPrecios.length > 0 && <span data-opor-sin-precios title={L.sinPrecios.map(x => `${x.simbolo}: ${x.error}`).join('\n')}>· {L.sinPrecios.length} sin precios</span>}
        <span style={{ flex: 1 }}/>
        <span data-sin-validar title={AYUDA_SIN_VALIDAR} style={{ fontSize: 12, padding: '1px 8px', borderRadius: 999, border: `1px solid ${AMARILLO}`, color: AMARILLO }}>Sin validar</span>
      </div>
      {titulo(LISTAS.rompe, L.rompe.length)}
      {tabla(L.rompe, 'rompe')}
      {titulo('A punto: pon la orden para mañana', L.aPunto.length)}
      {tabla(L.aPunto, 'aPunto')}
      <div style={{ padding: '12px 12px 6px', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
        <button data-ver-quitados onClick={() => setVerQuitados(x => !x)} disabled={!L.quitados.length}
          style={{ ...S.enlace, fontSize: 13, color: L.quitados.length ? B.enlace : B.apagado, cursor: L.quitados.length ? 'pointer' : 'default' }}>
          {L.quitados.length} quitado{L.quitados.length === 1 ? '' : 's'} por riesgo de menos del 3 % (posible OPA) {L.quitados.length ? (verQuitados ? '▾' : '▸') : ''}</button>
        <Pregunta a={AYUDA_QUITADOS}/>
      </div>
      {verQuitados && L.quitados.length > 0 && (
        <div data-quitados style={{ padding: '0 12px 12px' }}>
          {L.quitados.map(o => (
            <div key={o.simbolo + o.setup + o.lista} data-quitado={o.simbolo} onClick={() => onDetalle(o.simbolo)} style={{ cursor: 'pointer', fontSize: 13, padding: '3px 0', color: B.secundario }}>
              <b style={{ color: B.enlace }}>{o.simbolo}</b> · {SETUPS[o.setup]} ({o.lista === 'rompe' ? 'ha roto' : 'a punto'}) · entrada {fmt(o.entrada)}, stop {fmt(o.stop)} · riesgo {pct(o.riesgo)} — {MOTIVOS[o.quitado]}</div>))}
        </div>)}
    </div>)
}

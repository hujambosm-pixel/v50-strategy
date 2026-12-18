// components/ScreenerOportunidades.js — §352: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4, parte 2; bocetos
// bocetos/asesor-entradas.html y bocetos/asesor-setups.html). Los valores son los que pasan TODOS los filtros de la vista abierta
// (y el buscador); para cada uno se pide a /api/screener-oportunidades (tandas de 10, dos a la vez) lo que dan los setups en su última
// vela cerrada (lib/screener/oportunidades.js) y se enseñan dos listas: «Han roto hoy» y «A punto (pon la orden para mañana)»,
// ordenadas por fuerza relativa y riesgo. Los quitados (riesgo de menos del 3 %) salen aparte, plegados, con su motivo (pedido por
// Sergi: que se vea qué se quita y por qué). Los resultados viven en `cache` (un Map del screener: sobrevive al cambiar de pestaña y
// se vacía tras «Actualizar precios»). §353 (parte 3): al pasar el ratón por una fila, una VISTA PREVIA con su gráfico anotado; al pulsarla,
// la FICHA (gráfico anotado, puntuaciones con su cuenta, comprobaciones, «Por qué sale» y los botones «Abrir en el gráfico», «Alerta en la
// entrada» y «＋ Watchlist»). Las velas son las de «Charts» (velasCache y leeVelas del screener). Sin la pastilla «Sin validar»: la prueba
// contra el azar es de las ESTRATEGIAS (decisión de Sergi del 08/12); un setup se prueba cuando se usa en una.
import { useEffect, useMemo, useRef, useState } from 'react'
import { B, S, ROJO, VERDE, AMARILLO } from '../lib/screener/colores'
import { Grafico } from './ScreenerCharts'
import { velasGrafico } from '../lib/screener/graficos'
import { AYUDA_PUNTUACIONES, nivelPuntuacion, puntuaciones } from '../lib/screener/puntuaciones'
import { B as BA } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import ScreenerGaleria from './ScreenerGaleria'
import { LISTAS, MOTIVOS, SETUPS, VOLUMEN_FUERTE, ordenaOportunidades, FILTROS_OPOR, NOMBRES_FILTRO_OPOR, cuantosFiltrosOpor, filtroValeEn, filtrosDeSetup, motivosFiltro, recomendadosOpor } from '../lib/screener/oportunidades'

export const TANDA_OPOR = 10, TANDAS_OPOR_A_LA_VEZ = 2, VELAS_A_LA_VEZ = 4
export const COLOR_SETUP = { base: AMARILLO, taza: B.enlace, bandera: '#3fb9a8', retroceso: '#f0883e', triangulo: '#e87ac4', estructura: '#c6d84a', plana: '#b08968', vcp: '#56d4dd', pivote: '#a371f7' }
const fmt = (x, d = 2) => x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const pct = (x, d = 1) => x == null ? '—' : fmt(x * 100, d) + ' %'
const fechaCorta = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—'

const Pregunta = ({ a }) => <Ayuda etiqueta={a[0]} texto={<><b>{a[0]}</b><br/>{a[1]}{a[2] ? <><br/><span style={{ color: BA.secundario }}>Ejemplo: {a[2]}</span></> : null}</>}/>
export const AYUDA_OPORTUNIDADES = ['Oportunidades', 'La app mira cada valor que pasa TODOS los filtros de esta vista con los setups del catálogo, en su última vela cerrada. «Han roto hoy»: la base ajustada, el asa de la taza o la línea de arriba de una bandera alcista rompen por arriba, salta la orden de un retroceso (en el máximo de la vela verde que cerró sobre la línea de sus máximos más bajos), salta la orden de un triángulo, una cuña, un cambio de estructura, una base plana larga o un VCP (en el máximo de la vela que cerró sobre su línea de arriba, sobre el último máximo más bajo, sobre el techo de la base o sobre el pivote del VCP, bajando con cada vela de máximo más bajo) o salta un pivote episódico (una noticia: hueco, mucho volumen y máximos de un año). «A punto (pon la orden para mañana)»: la base, la taza o la bandera están formadas, o un retroceso, un triángulo, una cuña, un cambio de estructura, una base plana larga o un VCP ya dieron su señal; si dejas una orden de compra en el techo (en la bandera, en su línea de arriba llevada a mañana; en el retroceso, en el máximo de la vela de la señal) y el stop en el suelo (en el retroceso, el mínimo de esa vela), entras solo si rompe. Se ordenan por fuerza relativa (de 99 a 0) y, con la misma, por menos riesgo. Riesgo = (entrada − stop) ÷ entrada. Pulsa una fila para ver el detalle del valor.', 'Caja entre 100 y 108: orden de compra en 108, stop en 100, riesgo 8 ÷ 108 = 7,4 %. Si al día siguiente abre a 109, entras a 109 y el riesgo sube a 9 ÷ 109 = 8,3 %.']
export const AYUDA_QUITADOS = ['Quitados', 'Los que no pasan los filtros de su patrón (botón ⚙ de cada uno) no desaparecen: salen aquí con cada motivo. También los de riesgo de menos del 3 %: si el stop queda tan cerca de la entrada, casi siempre es una empresa que va a ser comprada (una OPA): el precio se queda quieto junto al de la oferta y parece una caja estrechísima, pero no va a romper.', 'Una empresa recibe una oferta a 50 $ y cotiza entre 49,60 y 50,00 durante semanas: caja de 0,40 $, riesgo 0,40 ÷ 50 = 0,8 %.']

// Lo que se ve en la columna «Detalle»: la caja, el asa y la taza, o el hueco y el volumen del pivote.
export function textoDetalle(o) {
  const hueco = o.hueco === true ? ' · abrió por encima' : ''
  if (o.setup === 'base') return `caja de ${o.caja?.n} velas${o.lista === 'rompe' ? hueco : ''}`
  if (o.setup === 'taza') return `asa de ${o.caja?.n} velas · taza −${fmt((1 - o.taza.fondo / o.taza.borde) * 100, 0)} %${o.lista === 'rompe' ? hueco : ''}`
  if (o.setup === 'bandera') return `${o.bandera?.banderin ? 'banderín' : 'bandera'} de ${o.caja?.n} velas · mástil +${fmt((o.bandera.pico / o.bandera.arranque - 1) * 100, 0)} %${o.lista === 'rompe' ? hueco : ''}`
  if (o.setup === 'vcp') { const x = o.vcp; return `${x.contracciones.length} contracciones (${x.contracciones.map(c => '−' + fmt(c.hondo * 100, 0) + ' %').join(' → ')}) · señal ${x.haceVelas ? `hace ${x.haceVelas} ${x.haceVelas === 1 ? 'vela' : 'velas'}` : 'hoy'}${o.lista === 'rompe' ? hueco : ''}` }   // §409
  if (o.setup === 'plana') { const x = o.plana; return `base de ${o.caja?.n} velas · ${x.toques} toques · señal ${x.haceVelas ? `hace ${x.haceVelas} ${x.haceVelas === 1 ? 'vela' : 'velas'}` : 'hoy'}${o.lista === 'rompe' ? hueco : ''}` }   // §407
  if (o.setup === 'estructura') { const x = o.estructura; return `bajada −${fmt(x.caida * 100, 0)} % · señal ${x.haceVelas ? `hace ${x.haceVelas} ${x.haceVelas === 1 ? 'vela' : 'velas'}` : 'hoy'}${o.lista === 'rompe' ? hueco : ''}` }   // §406
  if (o.setup === 'triangulo') { const x = o.triangulo; return `${x.nombre} de ${x.n} velas · señal ${x.haceVelas ? `hace ${x.haceVelas} ${x.haceVelas === 1 ? 'vela' : 'velas'}` : 'hoy'}${o.lista === 'rompe' ? hueco : ''}` }   // §404
  if (o.setup === 'retroceso') { const r = o.retroceso; return `retroceso −${fmt(r.ret * 100, 0)} % · señal ${r.haceVelas ? `hace ${r.haceVelas} ${r.haceVelas === 1 ? 'vela' : 'velas'}` : 'hoy'}${o.lista === 'rompe' ? hueco : ''}` }
  return `hueco +${fmt(o.hueco * 100, 1)} %`
}
// §354: la celda «Volumen»: en «Han roto hoy», el del día (×1,8); en «A punto», el de la caja frente a lo normal («caja ×0,7»). Verde si
// acompaña (ruptura ≥ ×1,5; caja < ×1, se ha secado), rojo si no (ruptura < ×1; caja > ×1,2). El tooltip, las tres cifras.
export function celdaVolumen(o) {
  const v = o.vol || {}
  const texto = o.lista === 'rompe' ? (v.ruptura == null ? '—' : `×${fmt(v.ruptura, 1)}`) : (v.sequia == null ? '—' : `caja ×${fmt(v.sequia, 1)}`)
  const bien = o.lista === 'rompe' ? v.ruptura != null && v.ruptura >= VOLUMEN_FUERTE : v.sequia != null && v.sequia < 1
  const mal = o.lista === 'rompe' ? v.ruptura != null && v.ruptura < 1 : v.sequia != null && v.sequia > 1.2
  const tip = [v.ruptura != null ? `Hoy: ${fmt(v.ruptura, 1)} veces el volumen medio de 50 sesiones` : null, v.sequia != null ? `En la caja: ${fmt(v.sequia, 1)} veces lo normal (menos de 1 = el volumen se ha secado)` : null,
    v.ud != null ? `Días que suben ÷ días que bajan (50 sesiones): ${fmt(v.ud, 2)}` : null].filter(Boolean).join('\n')
  return { texto, color: bien ? VERDE : mal ? ROJO : B.texto, tip }
}
export const AYUDA_VOLUMEN = ['Volumen', 'Los profesionales miran el volumen para saber si una ruptura es de verdad. En «Han roto hoy»: cuántas veces el volumen medio de las 50 sesiones anteriores negoció el día de la ruptura (en verde desde ×1,5; en rojo por debajo de ×1). En «A punto»: el volumen medio dentro de la caja (o del asa) frente a lo normal; por debajo de 1, se ha secado mientras el precio se estrechaba, buena señal (en rojo por encima de ×1,2). Al pasar el ratón, también los días que suben frente a los que bajan. Con el ⚙ de cada patrón puedes pedir un volumen mínimo al romper o un volumen seco dentro.', 'Media de 50 sesiones: 1 millón de acciones. El día de la ruptura negocia 1,8 millones → ×1,8 (en verde). Dentro de la caja, 600.000 de media → caja ×0,6.']

// Las filas de las listas a partir de las empresas y lo calculado: { rompe, aPunto, quitados, sinPrecios, pendientes, ultima }.
export function listasDe(empresas, cache, filtrosOpor = null, mercado = null) {
  const rompe = [], aPunto = [], quitados = [], sinPrecios = []
  const porSetup = Object.fromEntries(Object.keys(SETUPS).map(k => [k, { total: 0, pasan: 0 }]))   // §360: para «3 de 4» en cada patrón
  let pendientes = 0, ultima = null
  for (const e of empresas) {
    const r = cache.get(e.simbolo)
    if (!r) { pendientes++; continue }
    if (r.error || !r.oportunidades) { sinPrecios.push({ simbolo: e.simbolo, error: r.error || 'sin dato' }); continue }
    if (r.ultima && (!ultima || r.ultima > ultima)) ultima = r.ultima
    for (const o of r.oportunidades) {
      const f = { ...o, simbolo: e.simbolo, nombre: e.nombre, sector: e.sector, frPct: e.t?.frPct ?? null, ultima: r.ultima }
      const motivos = [...(o.quitado ? [{ k: o.quitado, texto: MOTIVOS[o.quitado] }] : []), ...motivosFiltro(f, filtrosOpor, { mercado, frPct: f.frPct, dist52: e.t?.dist52 ?? null })]
      if (porSetup[o.setup]) { porSetup[o.setup].total++; if (!motivos.length) porSetup[o.setup].pasan++ }
      if (motivos.length) quitados.push({ ...f, motivos }); else (o.lista === 'rompe' ? rompe : aPunto).push(f)
    }
  }
  return { rompe: ordenaOportunidades(rompe), aPunto: ordenaOportunidades(aPunto), quitados: ordenaOportunidades(quitados), porSetup, sinPrecios, pendientes, ultima }
}

export default function ScreenerOportunidades({ empresas, cache, pide, visible = true, detalle = null, onDetalle = () => {}, velasCache = null, leeVelas = null, mercado = null, onIrAValor = null, creaAlerta = null, anadeWatchlist = null, fichaInicial = null, inicialModo = null, inicialGaleria = null, filtrosOpor = null, onFiltrosOpor = null, inicialFiltroAbierto = null }) {
  const [ficha, setFicha] = useState(fichaInicial)   // la fila abierta en la ficha
  const [previa, setPrevia] = useState(null)   // { o, x, y }: la vista previa al pasar el ratón
  const [, setVelasN] = useState(0)
  // Las velas de un valor (las de «Charts»): se piden la primera vez que hacen falta.
  const colaVelas = useRef([]), activasVelas = useRef(0)
  const sigueVelas = () => {
    while (activasVelas.current < VELAS_A_LA_VEZ && colaVelas.current.length) {
      const { sy, desde, k } = colaVelas.current.shift(); activasVelas.current++
      Promise.resolve().then(() => desde ? leeVelas(sy, desde) : leeVelas(sy)).then(v => velasCache.set(k, { velas: v || [] }), err => velasCache.set(k, { error: err?.message || 'fallo' }))
        .then(() => { activasVelas.current--; setVelasN(x => x + 1); sigueVelas() })
    }
  }
  // §409: con `desde` (los casos de la galería de hace más de 5 años), las velas desde esa fecha, guardadas aparte.
  const velasDe = (sy, desde = null) => {
    if (!velasCache || !leeVelas) return null
    const k = desde ? `${sy}|${desde}` : sy, d = velasCache.get(k)
    if (d) return d
    velasCache.set(k, { cargando: true }); colaVelas.current.push({ sy, desde, k }); Promise.resolve().then(sigueVelas)
    return velasCache.get(k)
  }
  // §355: «Lista» o «Miniaturas» (un gráfico anotado por oportunidad, como «Charts»); se recuerda en el navegador.
  const [modo, setModo] = useState(inicialModo || 'lista')
  useEffect(() => { if (inicialModo) return; try { const m = localStorage.getItem('screener.oporModo'); if (m === 'lista' || m === 'miniaturas' || m === 'galeria') setModo(m) } catch (_) {} }, [])
  const ponModo = (m) => { setModo(m); setPrevia(null); try { localStorage.setItem('screener.oporModo', m) } catch (_) {} }
  const [, setVuelta] = useState(0)
  const [calc, setCalc] = useState(null)   // { hechos, total } mientras se calcula
  const [parado, setParado] = useState(false)
  const [verQuitados, setVerQuitados] = useState(false)
  // §383 (pedido por Sergi): pulsar el nombre de un patrón enseña solo ese (se pueden marcar varios; ninguno = todos) y pulsar una
  // cabecera ordena las tablas por esa columna (otra vez, al revés; una tercera, el orden de siempre: fuerza relativa y riesgo).
  const [ver, setVer] = useState([])
  const ponVer = (k) => setVer(v => v.includes(k) ? v.filter(x => x !== k) : [...v, k])
  const [orden, setOrden] = useState(null)   // { k, dir: 1 | -1 } o null
  const ponOrden = (k) => setOrden(o => !o || o.k !== k ? { k, dir: COLUMNAS_OPOR[k].tipo === 'num' ? -1 : 1 } : o.dir === (COLUMNAS_OPOR[k].tipo === 'num' ? -1 : 1) ? { k, dir: -o.dir } : null)
  // §360: los filtros de cada patrón (se guardan con la vista). La casilla vieja «solo con volumen ≥ ×1,5» (§354, en el navegador) se
  // convierte, la primera vez, en ese filtro en los tres patrones con ruptura de caja (no en el pivote) y se olvida.
  const [abierto, setAbierto] = useState(inicialFiltroAbierto)   // el setup con su panel de filtros abierto
  useEffect(() => { try { if (localStorage.getItem('screener.oporVolumen') !== '1') return; localStorage.removeItem('screener.oporVolumen'); if (!onFiltrosOpor || filtrosOpor) return
    const x = {}; for (const k of ['base', 'taza', 'bandera']) { x[k] = filtrosDeSetup(null); x[k].vol.on = true } onFiltrosOpor(x) } catch (_) {} }, [])
  const ponFiltro = (setup, cambio) => { if (!onFiltrosOpor) return; const x = { ...(filtrosOpor || {}) }; x[setup] = cambio === null ? filtrosDeSetup(null) : typeof cambio === 'function' ? cambio(filtrosDeSetup(x[setup])) : cambio; onFiltrosOpor(x) }
  const paraRef = useRef(false), enCurso = useRef(new Set())
  const faltan = visible && !parado && modo !== 'galeria' ? empresas.map(e => e.simbolo).filter(s => !cache.has(s) && !enCurso.current.has(s)) : []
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

  const L = listasDe(empresas, cache, filtrosOpor, mercado)
  const filtra = (filas) => ordenaFilas(ver.length ? filas.filter(o => ver.includes(o.setup)) : filas, orden)
  const rompeVer = filtra(L.rompe), aPuntoVer = filtra(L.aPunto)
  const cel = { padding: '5px 8px', borderBottom: `1px solid ${B.borde}`, whiteSpace: 'nowrap', textAlign: 'right' }
  const cab = { ...cel, position: 'sticky', top: 0, background: B.cabecera, color: B.titulo, fontWeight: 600, zIndex: 1 }
  const tabla = (filas, tipo) => (
    <table data-tabla data-lista-opor={tipo} style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
      <thead><tr>
        {[['valor', 'Valor', 'left'], ['setup', 'Setup', 'left'], ['fr', 'Fuerza rel.', 'right', 'Fuerza relativa en percentil (99 = de las que más suben)'],
          ['entrada', tipo === 'rompe' ? 'Entrada' : 'Orden de compra', 'right', tipo === 'rompe' ? 'El precio al que habrías entrado hoy' : 'Deja una orden de compra en este precio (el techo): entras solo si lo supera'],
          ['stop', 'Stop', 'right'], ['riesgo', 'Riesgo', 'right', '(entrada − stop) ÷ entrada'], ['volumen', 'Volumen', 'right', tipo === 'rompe' ? 'El volumen del día frente a la media de 50 sesiones' : 'El volumen dentro de la caja frente a lo normal (menos de 1 = se ha secado)'], ['detalle', 'Detalle', 'left'], ['sector', 'Sector', 'left']].map(([k, t, al, tip]) =>
          <th key={k} data-orden-opor={k} data-on={orden?.k === k ? (orden.dir > 0 ? 'sube' : 'baja') : '0'} title={(tip ? tip + '\n' : '') + 'Pulsa para ordenar por esta columna (otra vez, al revés; una tercera, el orden de siempre)'} onClick={() => ponOrden(k)}
            style={{ ...cab, textAlign: al, cursor: 'pointer', userSelect: 'none' }}>{t}{orden?.k === k ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}</th>)}
      </tr></thead>
      <tbody>
        {filas.map(o => (
          <tr key={o.simbolo + o.setup + o.lista} data-fila={o.simbolo} data-setup={o.setup} onClick={() => { setPrevia(null); setFicha(o) }} title="Pulsa para abrir su ficha"
            onMouseEnter={ev => { velasDe(o.simbolo); setPrevia({ o, x: ev.clientX, y: ev.clientY }) }} onMouseMove={ev => setPrevia(p => p && p.o === o ? { ...p, x: ev.clientX, y: ev.clientY } : p)} onMouseLeave={() => setPrevia(null)}
            style={{ cursor: 'pointer', background: ficha === o || detalle === o.simbolo ? B.sel : undefined }}>
            <td style={{ ...cel, textAlign: 'left' }}><b style={{ color: B.enlace }}>{o.simbolo}</b> <span style={{ color: B.secundario }}>{o.nombre}</span></td>
            <td style={{ ...cel, textAlign: 'left', color: COLOR_SETUP[o.setup] }}>● {SETUPS[o.setup]}</td>
            <td data-celda="fr" style={cel}>{o.frPct == null ? '—' : fmt(o.frPct, 0)}</td>
            <td data-celda="entrada" style={{ ...cel, color: B.titulo, fontWeight: 600 }}>{fmt(o.entrada)}</td>
            <td data-celda="stop" style={{ ...cel, color: ROJO }}>{fmt(o.stop)}</td>
            <td data-celda="riesgo" style={cel}>{pct(o.riesgo)}</td>
            {(() => { const cv = celdaVolumen(o); return <td data-celda="volumen" title={cv.tip} style={{ ...cel, color: cv.color }}>{cv.texto}</td> })()}
            <td style={{ ...cel, textAlign: 'left', color: B.secundario }}>{textoDetalle(o)}</td>
            <td style={{ ...cel, textAlign: 'left', color: B.secundario }}>{o.sector || '—'}</td>
          </tr>))}
        {!filas.length && <tr><td colSpan={9} style={{ ...cel, textAlign: 'center', color: B.secundario, padding: 14 }}>
          {L.pendientes ? 'Calculando…' : L.quitados.some(q => (q.lista === tipo)) ? 'Ninguno pasa los filtros de su patrón: míralos abajo, en «quitados».' : tipo === 'rompe' ? 'Ningún valor de esta vista ha roto en su última vela.' : 'Ningún valor de esta vista tiene ahora una base o una taza formada.'}</td></tr>}
      </tbody>
    </table>)
  // §355: la rejilla de miniaturas (4 por fila, como «Grandes» de «Charts»): cabecera con el valor, el setup, el riesgo y el volumen, y su
  // gráfico anotado. Pulsar abre la ficha.
  const rejilla = (filas, tipo) => (
    <div data-rejilla-opor={tipo} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, padding: '4px 12px 8px' }}>
      {filas.map(o => { const cv = celdaVolumen(o)
        return <div key={o.simbolo + o.setup + o.lista} data-mini={o.simbolo} data-setup={o.setup} onClick={() => setFicha(o)} title="Pulsa para abrir su ficha"
          style={{ background: B.tarjeta, border: `1px solid ${ficha === o ? B.selBorde : B.borde}`, borderRadius: 7, padding: '5px 7px 4px', cursor: 'pointer', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap', overflow: 'hidden', fontSize: 12 }}>
            <b style={{ color: B.enlace, fontSize: 14 }}>{o.simbolo}</b>
            <span style={{ color: COLOR_SETUP[o.setup] }}>● {SETUPS[o.setup]}</span>
            <span style={{ flex: 1 }}/>
            <span title="Riesgo: (entrada − stop) ÷ entrada">{pct(o.riesgo)}</span>
            <span title={cv.tip} style={{ color: cv.color }}>{cv.texto}</span>
          </div>
          <GraficoAnotado o={o} d={velasDe(o.simbolo)} medida="grande"/>
          <div style={{ display: 'flex', gap: 10, fontSize: 11, color: B.secundario }}>
            <span>{tipo === 'rompe' ? 'Entrada' : 'Orden'} <b style={{ color: VERDE }}>{fmt(o.entrada)}</b></span><span>Stop <b style={{ color: ROJO }}>{fmt(o.stop)}</b></span>
            <span style={{ flex: 1 }}/><span title="Fuerza relativa en percentil">FR {o.frPct == null ? '—' : fmt(o.frPct, 0)}</span></div>
        </div> })}
      {!filas.length && <div style={{ gridColumn: '1 / -1', color: B.secundario, textAlign: 'center', padding: 14 }}>{L.pendientes ? 'Calculando…' : L.quitados.some(q => (q.lista === tipo)) ? 'Ninguno pasa los filtros de su patrón: míralos abajo, en «quitados».' : tipo === 'rompe' ? 'Ningún valor de esta vista ha roto en su última vela.' : 'Ningún valor de esta vista tiene ahora una base o una taza formada.'}</div>}
    </div>)
  const titulo = (txt, n, extra) => <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 12px 6px', fontSize: 14 }}><b style={{ color: B.titulo }}>{txt} ({n})</b>{extra}</div>

  return (
    <div data-oportunidades>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '8px 12px', fontSize: 13, color: B.secundario }}>
        <span data-opor-estado>
          {modo === 'galeria' ? 'Cada patrón explicado, marcado por la misma regla que busca en tus valores' : calc ? `Calculando ${calc.hechos} de ${calc.total}…` : L.pendientes ? `${L.pendientes} sin calcular` : `Mirados ${empresas.length - L.sinPrecios.length} valores de la vista`}
          {modo !== 'galeria' && L.ultima ? ` · última vela del ${fechaCorta(L.ultima)}` : ''}</span>
        {calc && <button data-opor-parar onClick={parar} style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Parar</button>}
        {!calc && parado && L.pendientes > 0 && <button data-opor-seguir onClick={seguir} style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Seguir</button>}
        {L.sinPrecios.length > 0 && <span data-opor-sin-precios title={L.sinPrecios.map(x => `${x.simbolo}: ${x.error}`).join('\n')}>· {L.sinPrecios.length} sin precios</span>}
        <span style={{ flex: 1 }}/>
        <span data-modo-opor style={{ display: 'inline-flex', border: `1px solid ${B.borde}`, borderRadius: 6, overflow: 'hidden' }}>
          {[['lista', 'Lista', 'Las dos tablas'], ['miniaturas', 'Miniaturas', 'Un gráfico por oportunidad, con el patrón dibujado'], ['galeria', '📚 Galería', 'Cada patrón explicado: un ejemplo de libro y los casos reales, marcados por la misma regla']].map(([k, tx, tip]) =>
            <button key={k} data-modo={k} data-on={modo === k ? '1' : '0'} title={tip} onClick={() => ponModo(k)} style={{ fontFamily: B.letra, fontSize: 13, padding: '2px 12px', border: 'none', cursor: 'pointer', background: modo === k ? B.cabecera : 'transparent', color: modo === k ? B.titulo : B.secundario, fontWeight: modo === k ? 700 : 400 }}>{tx}</button>)}
        </span>
      </div>
      {modo === 'galeria' && <ScreenerGaleria velasDe={velasDe} GraficoAnotado={GraficoAnotado} porQueSale={porQueSale} celdaVolumen={celdaVolumen} inicial={inicialGaleria}/>}
      {modo !== 'galeria' && <>
      <FiltrosPatrones L={L} ver={ver} ponVer={ponVer} filtrosOpor={filtrosOpor} abierto={abierto} setAbierto={setAbierto} ponFiltro={onFiltrosOpor ? ponFiltro : null} mercado={mercado}/>
      {titulo(LISTAS.rompe, rompeVer.length, <Pregunta a={AYUDA_VOLUMEN}/>)}
      {modo === 'miniaturas' ? rejilla(rompeVer, 'rompe') : tabla(rompeVer, 'rompe')}
      {titulo('A punto: pon la orden para mañana', aPuntoVer.length)}
      {modo === 'miniaturas' ? rejilla(aPuntoVer, 'aPunto') : tabla(aPuntoVer, 'aPunto')}
      <div style={{ padding: '12px 12px 6px', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
        <button data-ver-quitados onClick={() => setVerQuitados(x => !x)} disabled={!L.quitados.length}
          style={{ ...S.enlace, fontSize: 13, color: L.quitados.length ? B.enlace : B.apagado, cursor: L.quitados.length ? 'pointer' : 'default' }}>
          {textoQuitados(L.quitados)} {L.quitados.length ? (verQuitados ? '▾' : '▸') : ''}</button>
        <Pregunta a={AYUDA_QUITADOS}/>
      </div>
      </>}
      {previa && <VistaPrevia p={previa} d={velasCache?.get(previa.o.simbolo)}/>}
      {ficha && <FichaOportunidad o={ficha} e={empresas.find(x => x.simbolo === ficha.simbolo)} d={velasDe(ficha.simbolo)} mercado={mercado} onCierra={() => setFicha(null)}
        onIrAValor={onIrAValor} creaAlerta={creaAlerta} anadeWatchlist={anadeWatchlist} onDetalle={onDetalle}/>}
      {modo !== 'galeria' && verQuitados && L.quitados.length > 0 && (
        <div data-quitados style={{ padding: '0 12px 12px' }}>
          {L.quitados.map(o => (
            <div key={o.simbolo + o.setup + o.lista} data-quitado={o.simbolo} onClick={() => setFicha(o)} style={{ cursor: 'pointer', fontSize: 13, padding: '3px 0', color: B.secundario }}>
              <b style={{ color: B.enlace }}>{o.simbolo}</b> · {SETUPS[o.setup]} ({o.lista === 'rompe' ? 'ha roto' : 'a punto'}) · entrada {fmt(o.entrada)}, stop {fmt(o.stop)} · riesgo {pct(o.riesgo)} — {o.motivos.map(x => x.texto).join(' · ')}</div>))}
        </div>)}
    </div>)
}

// §383: las columnas que se pueden ordenar y su valor (sin dato, siempre al final).
export const COLUMNAS_OPOR = Object.freeze({
  valor: { tipo: 'texto', de: o => o.simbolo }, setup: { tipo: 'texto', de: o => SETUPS[o.setup] }, fr: { tipo: 'num', de: o => o.frPct },
  entrada: { tipo: 'num', de: o => o.entrada }, stop: { tipo: 'num', de: o => o.stop }, riesgo: { tipo: 'num', de: o => o.riesgo },
  volumen: { tipo: 'num', de: o => o.lista === 'rompe' ? o.vol?.ruptura : o.vol?.sequia }, detalle: { tipo: 'texto', de: o => textoDetalle(o) }, sector: { tipo: 'texto', de: o => o.sector },
})
export function ordenaFilas(filas, orden) {
  if (!orden || !COLUMNAS_OPOR[orden.k]) return filas
  const c = COLUMNAS_OPOR[orden.k], vale = (x) => x != null && x !== '' && (c.tipo !== 'num' || Number.isFinite(x))
  return [...filas].sort((a, b) => { const x = c.de(a), y = c.de(b)
    if (!vale(x) || !vale(y)) return vale(x) ? -1 : vale(y) ? 1 : 0
    return orden.dir * (c.tipo === 'num' ? x - y : String(x).localeCompare(String(y), 'es', { sensitivity: 'base' })) })
}

// §360: «3 quitados · 2 sin volumen al romper · 1 posible OPA» (una fila con dos motivos cuenta en los dos).
export function textoQuitados(q) {
  if (!q.length) return '0 quitados'
  const c = {}; for (const o of q) for (const m of o.motivos || []) c[m.k] = (c[m.k] || 0) + 1
  const orden = ['riesgo', ...FILTROS_OPOR]
  return `${q.length} quitado${q.length === 1 ? '' : 's'} · ` + orden.filter(k => c[k]).map(k => `${c[k]} ${NOMBRES_FILTRO_OPOR[k]}`).join(' · ')
}

export const AYUDA_FILTROS_OPOR = {
  vol: ['Volumen el día de la ruptura', 'Cuántas veces el volumen medio de las 50 sesiones anteriores negocia el día que rompe. A los de «A punto» no se les aplica: aún no han roto (se verá mañana).', 'Media de 50 sesiones: 1 millón de acciones; el día de la ruptura, 1,8 millones → ×1,8: pasa con ×1,5.'],
  seca: ['Volumen seco dentro', 'El volumen medio dentro de la caja, el asa o la bandera frente a lo normal (las 50 velas de antes). Por debajo de 1, se ha secado mientras el precio descansaba.', 'Dentro, 600.000 de media frente a 1 millón → ×0,6: pasa con «como mucho ×1».'],
  merc: ['Mercado a favor', 'El SPY cierra por encima de su EMA 200. Si está por debajo, este filtro quita todo el patrón.', 'SPY a 600 y su EMA 200 a 580 → +3,4 %: pasa.'],
  fr: ['Fuerza relativa', 'Percentil de 0 a 99 frente a las ~600 empresas del screener (12 meses ponderados, como IBD). 80 = le ha ido mejor que al 80 %.', 'Fuerza relativa 74 con «70 o más»: pasa; con «80 o más»: se quita.'],
  ries: ['Riesgo entre', 'Riesgo = (entrada − stop) ÷ entrada. Con el mínimo quitas los stops demasiado pegados (se saltan por ruido) y con el máximo los que te hacen arriesgar mucho por acción.', 'Entrada 52,40 y stop 50,10 → 2,30 ÷ 52,40 = 4,4 %: pasa con «de 3 a 8 %».'],
  cerca: ['Cerca de máximos', 'A cuánto está el cierre del máximo de las últimas 52 semanas. Los patrones que rompen cerca de máximos no tienen vendedores atrapados más arriba.', 'Máximo 100 y cierre 94 → a un 6 %: pasa con «10 % o menos».'],
}
// §360: la fila de patrones con su ⚙ y el panel de filtros del abierto (boceto bocetos/oportunidades-filtros.html, opción A).
function FiltrosPatrones({ L, ver = [], ponVer = () => {}, filtrosOpor, abierto, setAbierto, ponFiltro, mercado }) {
  const caja = { width: 58, fontFamily: B.letra, fontSize: 13, background: B.cabecera, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: 4, padding: '1px 4px' }
  const f = abierto ? filtrosDeSetup(filtrosOpor?.[abierto]) : null
  const cambia = (k, campo, valor) => ponFiltro(abierto, (g) => ({ ...g, [k]: { ...g[k], [campo]: valor } }))
  const numero = (k, campo, paso = 1) => <input type="number" step={paso} data-filtro-valor={k + (campo === 'v' ? '' : ':' + campo)} value={f[k][campo]} disabled={!ponFiltro}
    onChange={ev => { const x = Number(ev.target.value); if (ev.target.value !== '' && Number.isFinite(x)) cambia(k, campo, x) }} style={caja}/>
  const filas = abierto ? [
    ['vol', 'Volumen el día de la ruptura, al menos', <>× {numero('vol', 'v', 0.1)}</>],
    ['seca', `Volumen seco dentro de ${abierto === 'taza' ? 'el asa' : abierto === 'bandera' ? 'la bandera' : 'la caja'}, como mucho`, <>× {numero('seca', 'v', 0.1)}</>],
    ['merc', `Mercado a favor (SPY sobre su EMA 200)${mercado == null ? ' · hoy sin dato' : ` · hoy ${mercado >= 0 ? '+' : ''}${fmt(mercado, 1)} %`}`, null],
    ['fr', 'Fuerza relativa, al menos', numero('fr', 'v')],
    ['ries', 'Riesgo entre', <>{numero('ries', 'a', 0.5)} y {numero('ries', 'b', 0.5)} %</>],
    ['cerca', 'A menos de este % del máximo de 52 semanas', <>{numero('cerca', 'v')} %</>],
  ].filter(([k]) => filtroValeEn(abierto, k)) : []
  return <div data-filtros-patrones style={{ padding: '4px 12px 2px' }}>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
      <span style={{ color: B.apagado, fontSize: 12 }} title="Pulsa el nombre de un patrón para ver solo ese (puedes marcar varios). Con ⚙, sus filtros: así la lista enseña solo los mejores; se guardan con la vista.">Patrones:</span>
      {ver.length > 0 && <button data-ver-todos onClick={() => ver.forEach(ponVer)} title="Volver a ver todos los patrones" style={{ ...S.enlace, fontSize: 12 }}>✕ Ver todos</button>}
      {Object.keys(SETUPS).map(k => { const n = cuantosFiltrosOpor(filtrosOpor, k), c = L.porSetup?.[k] || { total: 0, pasan: 0 }
        const on = ver.includes(k), apagado = ver.length > 0 && !on
        return <span key={k} data-patron={k} data-ver={on ? '1' : '0'} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', border: `1px solid ${on ? COLOR_SETUP[k] : abierto === k ? B.selBorde : B.borde}`, borderRadius: 999, padding: '1px 4px 1px 10px', background: on ? B.sel : B.cabecera, opacity: apagado ? 0.55 : 1 }}>
          <span data-ver-patron={k} onClick={() => ponVer(k)} title={on ? `Quitar «${SETUPS[k]}» de lo que se ve` : `Ver solo «${SETUPS[k]}» (pulsa otros para añadirlos)`} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
            <span style={{ color: COLOR_SETUP[k] }}>●</span><span style={{ color: B.texto, fontWeight: on ? 700 : 400 }}>{SETUPS[k]}</span>
            <span data-patron-cuenta={k} style={{ color: B.apagado }} title="Pasan sus filtros, de los que da hoy este patrón">{c.pasan} de {c.total}</span></span>
          <button data-patron-filtros={k} data-on={n ? '1' : '0'} title={`Filtros de «${SETUPS[k]}»`} onClick={() => setAbierto(abierto === k ? null : k)}
            style={{ ...S.boton, padding: '0 8px', fontSize: 12, color: n ? B.enlace : B.secundario, borderColor: n ? B.enlace : B.borde }}>⚙{n ? ' ' + n : ''}</button></span> })}
    </div>
    {abierto && <div data-panel-opor={abierto} style={{ marginTop: 6, maxWidth: 640, background: B.tarjeta, border: `1px solid ${B.selBorde}`, borderRadius: 8, padding: '8px 12px', fontSize: 13 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}><b style={{ color: B.titulo }}><span style={{ color: COLOR_SETUP[abierto] }}>●</span> Filtros de «{SETUPS[abierto]}»</b>
        <span style={{ flex: 1 }}/><button onClick={() => setAbierto(null)} title="Cerrar" style={{ ...S.enlace, fontSize: 14 }}>✕</button></div>
      {filas.map(([k, txt, extra]) => <div key={k} data-filtro-opor={k} style={{ display: 'grid', gridTemplateColumns: '22px 1fr auto', gap: 6, alignItems: 'center', padding: '3px 0', borderBottom: `1px dashed ${B.borde}` }}>
        <input type="checkbox" data-filtro-casilla={k} checked={!!f[k].on} disabled={!ponFiltro} onChange={ev => cambia(k, 'on', ev.target.checked)}/>
        <span style={{ color: B.texto, display: 'inline-flex', alignItems: 'center', gap: 4 }}>{txt}<Pregunta a={AYUDA_FILTROS_OPOR[k]}/></span><span style={{ color: B.secundario }}>{extra}</span></div>)}
      {abierto === 'pivote' && <div style={{ color: B.apagado, fontSize: 12, marginTop: 4 }}>El pivote ya exige ×2,5 de volumen en su regla: aquí no hay filtros de volumen.</div>}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        <button data-filtros-recomendados disabled={!ponFiltro} onClick={() => ponFiltro(abierto, recomendadosOpor(abierto))} style={{ ...S.boton, padding: '2px 10px', fontSize: 12 }}
          title={`${filtroValeEn(abierto, 'vol') ? 'Volumen al romper ×1,5 o más, ' : ''}mercado a favor y fuerza relativa 70 o más`}>Cargar los recomendados</button>
        <button data-filtros-ninguno disabled={!ponFiltro} onClick={() => ponFiltro(abierto, null)} style={{ ...S.boton, padding: '2px 10px', fontSize: 12 }}>Ninguno</button>
        <span style={{ color: B.apagado, fontSize: 12 }}>Se guardan con la vista (botón «Guardar» de arriba).</span></div>
    </div>}
  </div>
}

// ── §353: gráfico anotado, vista previa y ficha ──
export const AJUSTES_FICHA = Object.freeze({ tipo: 'velas', ema200: false, ema50: true, ema20: false, vol: true })
const NOMBRE_CAJA = { base: 'Base ajustada', taza: 'Asa', plana: 'Base plana' }
// Las anotaciones de una fila (para Grafico): la caja o el asa, la «U» de la taza, el mástil y las dos líneas de la bandera (§359) y las
// rayas de entrada y stop.
export function anotaDe(o) {
  const col = COLOR_SETUP[o.setup], niveles = [{ precio: o.entrada, color: VERDE, texto: `${o.lista === 'rompe' ? 'Entrada' : 'Orden'} ${fmt(o.entrada)}` }, { precio: o.stop, color: ROJO, texto: `Stop ${fmt(o.stop)}` }]
  if (o.bandera) { const b = o.bandera, ex = b.enHoy ? 0 : 1
    return { lineas: [{ desde: b.fechaArranque, y0: b.arranque, hasta: b.fechaPico, y1: b.pico, color: AMARILLO, texto: `Mástil +${fmt((b.pico / b.arranque - 1) * 100, 0)} %`, grosor: 2 },
      { desde: b.fechaPico, y0: b.arriba.y0, hasta: b.hasta, y1: b.arriba.y1, extra: ex, color: col, texto: b.banderin ? 'Banderín' : 'Bandera' }, { desde: b.fechaAbajo, y0: b.abajo.y0, hasta: b.hasta, y1: b.abajo.y1, extra: ex, color: col }], niveles, desdeNiveles: b.fechaAbajo } }
  if (o.retroceso) { const r = o.retroceso   // §382: la caída del techo al mínimo y la línea de los máximos más bajos (de Q a la vela de la señal)
    return { lineas: [{ desde: r.fechaTecho, y0: r.techo, hasta: r.fechaSuelo, y1: r.suelo, color: ROJO, texto: `Retroceso −${fmt(r.ret * 100, 0)} %`, grosor: 1.2 },
      { desde: r.fechaQ, y0: r.q, hasta: r.fechaSenal, y1: r.linea, extra: 1, color: col, texto: 'Línea', grosor: 2 }], niveles, desdeNiveles: r.fechaSenal } }
  if (o.estructura) { const x = o.estructura   // §406: el zigzag y el nivel que rompe
    return { lineas: [{ desde: x.fechaA, y0: x.techoA, hasta: x.fechaX, y1: x.sueloX, color: col, grosor: 1.2 }, { desde: x.fechaX, y0: x.sueloX, hasta: x.fechaB, y1: x.nivel, color: col, grosor: 1.2 },
      { desde: x.fechaB, y0: x.nivel, hasta: x.fechaY, y1: x.sueloY, color: col, grosor: 1.2 }, { desde: x.fechaB, y0: x.nivel, hasta: x.fechaSenal, y1: x.nivel, color: col, texto: 'Máximo más bajo', grosor: 2 }], niveles, desdeNiveles: x.fechaSenal } }
  if (o.vcp) { const x = o.vcp, C = x.contracciones, u = C[C.length - 1]   // §409: el zigzag de las contracciones y el pivote
    const lineas = C.flatMap((c, i) => [{ desde: c.fechaH, y0: c.alto, hasta: c.fechaL, y1: c.bajo, color: col, texto: `−${fmt(c.hondo * 100, 0)} %`, grosor: 1.2 },
      ...(i + 1 < C.length ? [{ desde: c.fechaL, y0: c.bajo, hasta: C[i + 1].fechaH, y1: C[i + 1].alto, color: col, grosor: 1.2 }] : [])])
    return { lineas: [...lineas, { desde: u.fechaH, y0: x.pivote, hasta: x.fechaSenal, y1: x.pivote, color: col, texto: 'Pivote', grosor: 2 }], niveles, desdeNiveles: x.fechaSenal } }
  if (o.triangulo) { const x = o.triangulo   // §404: sus dos líneas, del techo a la vela de la señal
    return { lineas: [{ desde: x.fechaTecho, y0: x.arriba.y0, hasta: x.fechaSenal, y1: x.arriba.y1, color: col, texto: x.nombre[0].toUpperCase() + x.nombre.slice(1), grosor: 2 },
      { desde: x.fechaAbajo, y0: x.abajo.y0, hasta: x.fechaSenal, y1: x.abajo.y1, color: col, grosor: 2 }], niveles, desdeNiveles: x.fechaSenal } }
  if (!o.caja) return { niveles }
  return { cajas: [{ desde: o.caja.desde, hasta: o.caja.hasta, techo: o.caja.techo, suelo: o.caja.suelo, color: col, texto: NOMBRE_CAJA[o.setup] }],
    taza: o.taza ? { fechaBorde: o.taza.fechaBorde, borde: o.taza.borde, fechaFondo: o.taza.fechaFondo, fondo: o.taza.fondo, fechaAsa: o.caja.desde, techo: o.caja.techo, color: col } : null, niveles }
}
// Cuántas velas diarias enseñar: desde 25 antes del borde de la taza o de la caja, como poco 126 (6 meses) y como mucho 260. §359: en la
// bandera, desde 25 antes del arranque del mástil y como poco 60 (con 6 meses, la bandera quedaba aplastada contra el borde derecho).
export function cuantasVelas(diarias, o) {
  const desde = o?.taza?.fechaBorde || o?.bandera?.fechaArranque || o?.retroceso?.fechaTecho || o?.triangulo?.fechaTecho || o?.estructura?.fechaA || o?.vcp?.fechaP || o?.caja?.desde
  if (!desde || !diarias?.length) return 126
  const k = diarias.findIndex(v => v.date >= desde)
  if (o?.vcp) return Math.max(126, Math.min(260, k < 0 ? 126 : diarias.length - k + 90))   // §409: que se vea la subida de antes
  const minimo = o?.bandera || o?.retroceso || o?.triangulo || o?.estructura ? 60 : 126
  return Math.max(minimo, Math.min(260, k < 0 ? minimo : diarias.length - k + 25))
}
// §358: con `o` vacío (la galería, cuando la regla no ve nada), el gráfico sin anotaciones.
export function GraficoAnotado({ o, d, medida }) {
  const g = useMemo(() => d?.velas ? velasGrafico(d.velas, 'diario', cuantasVelas(d.velas, o)) : null, [d, o])
  if (!d || d.cargando) return <div style={{ color: B.apagado, fontSize: 12, padding: 30, textAlign: 'center' }}>Cargando el gráfico…</div>
  if (d.error || !g?.velas.length) return <div style={{ color: ROJO, fontSize: 12, padding: 30, textAlign: 'center' }}>Sin precios guardados</div>
  return <Grafico velas={g.velas} ajustes={AJUSTES_FICHA} grande={medida !== 'previa'} marco="diario" medida={medida === 'grande' ? null : medida} anota={o ? anotaDe(o) : null} conCruz={medida !== 'previa'}/>
}
function VistaPrevia({ p, d }) {
  const ancho = 440, x = typeof window !== 'undefined' ? Math.min(window.innerWidth - ancho - 10, p.x + 18) : p.x, y = typeof window !== 'undefined' ? Math.min(window.innerHeight - 220, p.y + 12) : p.y
  return <div data-vista-previa={p.o.simbolo} style={{ position: 'fixed', left: x, top: y, width: ancho, zIndex: 2900, pointerEvents: 'none', background: B.tarjeta, border: `1px solid ${B.selBorde}`, borderRadius: 8, padding: '6px 8px', boxShadow: `0 10px 30px ${B.sombra}` }}>
    <div style={{ fontSize: 12, marginBottom: 3 }}><b style={{ color: B.enlace }}>{p.o.simbolo}</b> <span style={{ color: COLOR_SETUP[p.o.setup] }}>● {SETUPS[p.o.setup]}</span> <span style={{ color: B.secundario }}>· riesgo {pct(p.o.riesgo)}</span></div>
    <GraficoAnotado o={p.o} d={d} medida="previa"/>
  </div>
}
const COLOR_NIVEL = { bien: VERDE, regular: AMARILLO, mal: ROJO, nada: B.apagado }
const Pastilla = ({ nombre, valor, cuenta, total }) => <div data-pastilla={nombre} title={cuenta || ''} style={{ textAlign: 'center', minWidth: 74 }}>
  <div style={{ fontSize: 11, color: B.secundario, marginBottom: 2 }}>{nombre}</div>
  <div style={{ display: 'inline-block', minWidth: 40, padding: '2px 8px', borderRadius: 999, fontWeight: 700, fontSize: total ? 15 : 13, color: COLOR_NIVEL[nivelPuntuacion(valor)], border: `1px solid ${COLOR_NIVEL[nivelPuntuacion(valor)]}` }}>{valor == null ? '—' : valor}</div></div>
// Por qué sale, con la cuenta del riesgo.
export function porQueSale(o) {
  const cuenta = `Entrada ${fmt(o.entrada)}, stop ${fmt(o.stop)}: (${fmt(o.entrada)} − ${fmt(o.stop)}) ÷ ${fmt(o.entrada)} = ${pct(o.riesgo)} de riesgo.`
  if (o.setup === 'base') return `${o.lista === 'rompe' ? 'Hoy ha superado' : 'Lleva'} una caja estrecha de ${o.caja.n} velas entre ${fmt(o.caja.suelo)} y ${fmt(o.caja.techo)}, cerca de su máximo de 52 semanas y sobre su media de 50 sesiones${o.lista === 'rompe' ? (o.hueco ? '; abrió ya por encima del techo' : '') : '; si mañana supera el techo, rompe'}. ${cuenta}`
  if (o.setup === 'taza') return `Cayó un ${fmt((1 - o.taza.fondo / o.taza.borde) * 100, 0)} % desde ${fmt(o.taza.borde)} hasta ${fmt(o.taza.fondo)}, volvió arriba dibujando una «U» y hace un asa de ${o.caja.n} velas entre ${fmt(o.caja.suelo)} y ${fmt(o.caja.techo)}${o.lista === 'rompe' ? '; hoy ha roto el asa' : '; si supera el techo del asa, rompe'}. ${cuenta}`
  if (o.setup === 'bandera') { const b = o.bandera
    return `Subió un ${fmt((b.pico / b.arranque - 1) * 100, 0)} % (de ${fmt(b.arranque)} a ${fmt(b.pico)}: el mástil) y descansa ${o.caja.n} velas en un ${b.banderin ? 'banderín (líneas que se juntan)' : 'canal plano o hacia abajo'}, con las líneas apoyadas en las mechas${o.lista === 'rompe' ? `; hoy ha superado la línea de arriba${o.hueco ? ' (abrió ya por encima)' : ''}` : '; si mañana supera la línea de arriba, rompe'}. Stop en el mínimo de la bandera. Objetivo de referencia (la altura del mástil): ${fmt(b.objetivo)}. ${cuenta}` }
  if (o.setup === 'vcp') { const x = o.vcp, C = x.contracciones   // §409
    return `Venía de subir un ${fmt(x.subida * 100, 0)} % y descansa haciendo ${C.length} contracciones cada vez más pequeñas (${C.map(c => '−' + fmt(c.hondo * 100, 0) + ' %').join(' → ')}): quedan pocos vendedores. El ${fechaCorta(x.fechaSenal)} una vela cerró por encima del pivote (${fmt(x.pivote)}, el techo de la última) y de su EMA 50${x.volSenal ? ` con ${fmt(x.volSenal, 1)} veces su volumen normal` : ''}: es la señal${o.lista === 'rompe' ? `; hoy ha llegado a la orden${o.hueco ? ' (abrió ya por encima)' : ''}` : `; la orden va en ${fmt(o.entrada)} (el máximo de esa vela${x.bajadas ? `, bajado ${x.bajadas} ${x.bajadas === 1 ? 'vez' : 'veces'} con velas de máximo más bajo` : ''}) y se cancela si cierra bajo la EMA 50 o toca el stop`}. Stop en el mínimo de la última contracción. ${cuenta}` }
  if (o.setup === 'plana') { const x = o.plana   // §407
    return `Tras subir, lleva ${o.caja.n} velas bajo un techo plano en ${fmt(o.caja.techo)}, cerca de su máximo de un año: lo ha tocado ${x.toques} veces y el fondo está en ${fmt(o.caja.suelo)} (−${fmt(x.hondo * 100, 0)} %). El ${fechaCorta(x.fechaSenal)} una vela cerró por encima del techo y de su EMA 50: es la señal${o.lista === 'rompe' ? `; hoy ha llegado a la orden${o.hueco ? ' (abrió ya por encima)' : ''}` : `; la orden va en ${fmt(o.entrada)} (el máximo de esa vela${x.bajadas ? `, bajado ${x.bajadas} ${x.bajadas === 1 ? 'vez' : 'veces'} con velas de máximo más bajo` : ''}) y se cancela si cierra bajo la EMA 50 o toca el stop`}. Stop en el mínimo de las 10 últimas velas de la base. ${cuenta}` }
  if (o.setup === 'estructura') { const x = o.estructura   // §406
    return `Venía bajando: desde ${fmt(x.techoA)} hizo un mínimo más bajo en ${fmt(x.sueloX)} (−${fmt(x.caida * 100, 0)} %) y un máximo más bajo en ${fmt(x.nivel)}; después, un mínimo más alto en ${fmt(x.sueloY)}. El ${fechaCorta(x.fechaSenal)} una vela cerró por encima de ${fmt(x.nivel)}: la estructura ha cambiado${o.lista === 'rompe' ? `; hoy ha llegado a la orden${o.hueco ? ' (abrió ya por encima)' : ''}` : `; la orden va en ${fmt(o.entrada)} (el máximo de esa vela${x.bajadas ? `, bajado ${x.bajadas} ${x.bajadas === 1 ? 'vez' : 'veces'} con velas de máximo más bajo` : ''}) y se cancela si toca el stop`}. Stop en el mínimo más alto. ${cuenta}` }
  if (o.setup === 'triangulo') { const x = o.triangulo   // §404
    return `Sobre su EMA 50, hizo techo en ${fmt(x.techo)} y las velas se han ido estrechando ${x.n} velas entre dos líneas apoyadas en las mechas (${x.nombre}). El ${fechaCorta(x.fechaSenal)} una vela cerró por encima de la línea de arriba: es la señal${o.lista === 'rompe' ? `; hoy ha llegado a la orden${o.hueco ? ' (abrió ya por encima)' : ''}` : `; la orden va en ${fmt(o.entrada)} (el máximo de esa vela${x.bajadas ? `, bajado ${x.bajadas} ${x.bajadas === 1 ? 'vez' : 'veces'} con velas de máximo más bajo` : ''}) y se cancela si cierra bajo la EMA 50 o toca el stop`}. Stop en el último mínimo apoyado en la línea de abajo. ${cuenta}` }
  if (o.setup === 'retroceso') { const r = o.retroceso
    return `En tendencia alcista, hizo techo en ${fmt(r.techo)} cerca de su máximo de un año y retrocedió un ${fmt(r.ret * 100, 0)} % hasta ${fmt(r.suelo)}, con máximos cada vez más bajos. El ${fechaCorta(r.fechaSenal)} una vela verde cerró sobre la línea de esos máximos (y sobre su EMA 50): es la señal${o.lista === 'rompe' ? `; hoy ha superado el máximo de esa vela${o.hueco ? ' (abrió ya por encima)' : ''}` : `; la orden va en su máximo, ${fmt(o.entrada)}, y vive hasta 5 velas (se cancela si pierde ${fmt(r.suelo)})`}. Stop en el mínimo de la vela de la señal. ${cuenta}` }
  return `Una noticia: abrió con un hueco de ${fmt(o.hueco * 100, 1)} %, negoció ${fmt(o.volRel, 1)} veces lo normal y cerró cerca de su máximo de un año. Entrada al cierre y stop en el mínimo del día. ${cuenta}`
}
export function FichaOportunidad({ o, e, d, mercado, onCierra, onIrAValor, creaAlerta, anadeWatchlist, onDetalle }) {
  const [hecho, setHecho] = useState(null)   // texto tras un botón
  useEffect(() => {
    if (typeof window === 'undefined') return
    const k = (ev) => { if (ev.key === 'Escape') onCierra() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const pu = puntuaciones(e, o.riesgo, o.vol)
  const ult = d?.velas?.length ? d.velas[d.velas.length - 1] : null
  const t = e?.t || {}
  const ck = [
    ['Fundamentales sólidos (calidad 60 o más)', pu.calidad == null ? null : pu.calidad >= 60, `Calidad ${pu.calidad ?? '—'}: ${pu.cuentas.calidad}`],
    ['Valor líder (fuerza relativa 80 o más)', pu.momento == null ? null : pu.momento >= 80, pu.cuentas.momento],
    ['Cerca de máximos (a menos del 10 %)', t.dist52 == null ? null : t.dist52 <= 10, `A ${fmt(t.dist52, 1)} % del máximo de 52 semanas`],
    ['Mercado a favor (SPY sobre su EMA 200)', mercado == null ? null : mercado > 0, mercado == null ? 'Sin dato del SPY' : `SPY a ${fmt(mercado, 1)} % de su EMA 200`],
    ['Estructura de bajo riesgo (8 % o menos)', o.riesgo <= 0.08 + 1e-12, `Riesgo ${pct(o.riesgo)}`],
    o.lista === 'rompe' ? ['Rompe con volumen (×1,5 o más)', o.vol?.ruptura == null ? null : o.vol.ruptura >= VOLUMEN_FUERTE - 1e-12, pu.cuentas.volumen]
      : ['Volumen seco en la caja (menos de lo normal)', o.vol?.sequia == null ? null : o.vol.sequia < 1, pu.cuentas.volumen]]
  const boton = { ...S.boton, padding: '5px 12px', fontSize: 13 }
  const haz = async (fn, ok) => { if (!fn) return; setHecho('…'); try { setHecho(ok(await fn())) } catch (err) { setHecho('⚠ ' + (err?.message || 'No se pudo')) } }
  return (
    <div data-ficha-opor={o.simbolo} onClick={onCierra} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={ev => ev.stopPropagation()} style={{ width: 880, maxWidth: '95vw', maxHeight: '94vh', overflowY: 'auto', background: B.tarjeta, border: `1px solid ${B.selBorde}`, borderRadius: 10, padding: '12px 16px', boxShadow: `0 16px 40px ${B.sombra}`, color: B.texto, fontSize: 13 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <b style={{ color: B.enlace, fontSize: 20 }}>{o.simbolo}</b>
          <span style={{ color: B.titulo, fontSize: 15 }}>{e?.nombre}</span>
          <span style={{ color: B.secundario }}>{e?.sector || ''}{e?.m?.capitalizacion != null ? ` · capitalización ${fmt(e.m.capitalizacion / 1000, 1)} mil M$` : ''}</span>
          <span style={{ flex: 1 }}/>
          <button data-cierra-ficha onClick={onCierra} style={boton}>✕ Cerrar</button>
        </div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'baseline', margin: '6px 0 8px', flexWrap: 'wrap' }}>
          {ult && <b style={{ fontSize: 18, color: B.titulo }}>{fmt(ult.close)} $</b>}
          <span style={{ color: COLOR_SETUP[o.setup], border: `1px solid ${COLOR_SETUP[o.setup]}`, borderRadius: 999, padding: '0 8px' }}>● {SETUPS[o.setup]} · {o.lista === 'rompe' ? 'ha roto hoy' : 'a punto'}</span>
          <span style={{ color: B.secundario }}>última vela del {fechaCorta(o.ultima)}</span>
        </div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 8 }}>
          <div><div style={{ fontSize: 11, color: B.secundario, letterSpacing: 1 }}>POSICIÓN</div><div style={{ display: 'flex', gap: 4 }}>
            <Pastilla nombre="Total" valor={pu.posicion} total cuenta="Media de Calidad, Crecimiento y Momento"/><Pastilla nombre="Calidad" valor={pu.calidad} cuenta={pu.cuentas.calidad}/><Pastilla nombre="Crecimiento" valor={pu.crecimiento} cuenta={pu.cuentas.crecimiento}/><Pastilla nombre="Momento" valor={pu.momento} cuenta={pu.cuentas.momento}/></div></div>
          <div><div style={{ fontSize: 11, color: B.secundario, letterSpacing: 1 }}>ENTRADA</div><div style={{ display: 'flex', gap: 4 }}>
            <Pastilla nombre="Total" valor={pu.entrada} total cuenta="Media de Ruptura, Volumen, Riesgo y Momento"/><Pastilla nombre="Ruptura" valor={pu.ruptura} cuenta={pu.cuentas.ruptura}/><Pastilla nombre="Volumen" valor={pu.volumen} cuenta={pu.cuentas.volumen}/><Pastilla nombre="Riesgo" valor={pu.riesgo} cuenta={pu.cuentas.riesgo}/></div></div>
          <Pregunta a={AYUDA_PUNTUACIONES}/>
        </div>
        <div style={{ display: 'flex', gap: 22, margin: '4px 0 8px', fontSize: 15 }}>
          <span>{o.lista === 'rompe' ? 'ENTRADA' : 'ORDEN DE COMPRA'} <b data-ficha-entrada style={{ color: VERDE }}>{fmt(o.entrada)}</b></span>
          <span>STOP INICIAL <b data-ficha-stop style={{ color: ROJO }}>{fmt(o.stop)}</b></span>
          <span>RIESGO <b>{pct(o.riesgo)}</b></span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
          <button data-boton-ficha="grafico" disabled={!onIrAValor} onClick={() => onIrAValor?.(o.simbolo, 'watchlist')} style={boton} title="Abre el gráfico grande del valor">Abrir en el gráfico ↗</button>
          <button data-boton-ficha="alerta" disabled={!creaAlerta} onClick={() => haz(() => creaAlerta(o, ult?.close ?? null), () => `✓ Alerta creada: avisa cuando toque ${fmt(o.entrada)}`)} style={boton} title="Crea una alerta «Toca el precio» en la entrada (una vez)">🔔 Alerta en la entrada</button>
          <button data-boton-ficha="watchlist" disabled={!anadeWatchlist} onClick={() => haz(() => anadeWatchlist(o.simbolo, e?.nombre), r => r?.ya ? `${o.simbolo} ya estaba en tu Watchlist` : `✓ ${o.simbolo} añadido a tu Watchlist (grupo «Screener»)`)} style={boton}>＋ Watchlist</button>
          <button data-boton-ficha="detalle" onClick={() => { onCierra(); onDetalle(o.simbolo) }} style={{ ...S.enlace, fontSize: 13 }}>Ver sus cifras ›</button>
          {hecho && <span data-hecho-ficha style={{ color: hecho.startsWith('⚠') ? ROJO : VERDE }}>{hecho}</span>}
        </div>
        <GraficoAnotado o={o} d={d} medida="ficha"/>
        <div style={{ display: 'flex', gap: '4px 18px', flexWrap: 'wrap', margin: '8px 0' }}>
          {ck.map(([tx, okk, tt]) => <span key={tx} data-comprobacion={okk == null ? 'nada' : okk ? 'si' : 'no'} title={tt} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
            <span style={{ display: 'inline-block', width: 16, height: 16, lineHeight: '16px', textAlign: 'center', borderRadius: 8, fontSize: 11, fontWeight: 700, color: '#fff', background: okk == null ? B.apagado : okk ? VERDE : ROJO }}>{okk == null ? '?' : okk ? '✓' : '✕'}</span>{tx}</span>)}
        </div>
        <div data-por-que style={{ color: B.secundario, lineHeight: 1.5 }}><b style={{ color: B.titulo }}>Por qué sale:</b> {porQueSale(o)}</div>
      </div>
    </div>)
}

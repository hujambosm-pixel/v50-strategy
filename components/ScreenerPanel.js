// components/ScreenerPanel.js — la pantalla «Screener» (docs/screener.md; boceto bocetos/screener.html, diseño A «Panel +
// tabla»): pestañas de vistas arriba, el embudo, el panel de filtros a la izquierda (como el Backtesting) y la tabla a la
// derecha. Las cifras de cada empresa vienen ya calculadas de la base (lib/screener/datos.js); aquí solo se filtra y se
// ordena (lib/screener/filtros.js). No toca el motor ni ninguna cifra del resto de la app.
import { useEffect, useMemo, useRef, useState } from 'react'
import { B as BA, S as SA } from '../lib/builder/estilo'   // las ventanas y los «?» (fuera del div de la pantalla) siguen con los de la app
import { B, S, ROJO, VERDE, AMARILLO, CSS_TABLA, GRAF, varsTema } from '../lib/screener/colores'
import Ayuda from './BuilderAyuda'
import ConLimpiar from './LimpiarBusqueda'
import { ctxConSesion, fetchConSesion, hayConfigSupabase } from '../lib/supabase'
import { sinTildes } from '../lib/builder/buscar'
import { avisoDatosViejos } from '../lib/screener/puestaAlDia'
import { conTecnico, empresasDeFilas, fechaDatos, fechaTecnico, leerFilasEmpresas, leerReferencias, leerVelasGrafico } from '../lib/screener/datos'
import ScreenerCharts from './ScreenerCharts'
import ScreenerOportunidades, { AYUDA_OPORTUNIDADES } from './ScreenerOportunidades'
import { MARCOS } from '../lib/screener/graficos'
import { MERCADO, REFERENCIAS_TECNICO, cifrasTecnicas } from '../lib/screener/tecnico'
import { AYUDAS, FILTROS, FILTRO, enUniverso, evaluaVista, fmt, pasa } from '../lib/screener/filtros'
import { POR_QUE_FUERA, SECTORES } from '../lib/screener/sectores'
import { VISTAS_EJEMPLO, normalizaVista, textoVista, vistaNueva } from '../lib/screener/vista'
import { normalizaFiltrosOpor } from '../lib/screener/oportunidades'
import { borrarVista, cambiarVista, creaEjemplos, crearVista, listarVistas, nombreLimpio } from '../lib/screener/vistasBase'
import { cifrasDe, opcionElegida, opcionesDe, textoCondicion, textoEncendido } from '../lib/screener/opciones'
import ScreenerCifras from './ScreenerCifras'
import { COLUMNA, COLUMNAS, GRUPOS_COLUMNAS, columnasDe, conColumna, exigidoDe, mueveColumna, textoCelda } from '../lib/screener/columnas'
import { loadSettings, saveSettingsRemote } from '../lib/settings'
import { Papelera, Pregunta } from './VentanaPregunta'
import { anadirAWatchlist, guardarComoLista, nombrePropuesto } from '../lib/screener/lista'
import { guardarAlerta } from '../lib/alertas/guardadas'
import { alertaNueva } from '../lib/alertas/pantalla'
import { SETUPS } from '../lib/screener/oportunidades'
import { esDeTarjetas, fotoDe } from '../lib/fotoEstrategia'
import TesisEnlace from './TesisEnlace'
import BuscadorEstrategia from './BuscadorEstrategia'
import { FilaVelas } from './BarraGrafico'
import { velasPorDefecto } from '../lib/condicionesSimulacion'
import { listarEnlacesTesis, tesisDe } from '../lib/tesis'

const copia = (x) => JSON.parse(JSON.stringify(x))
// §15: el «?» junto a las pestañas de los filtros.
export const AYUDA_FILTROS = ['Filtros', 'Pestañas: «Universo y sectores», «1 · Fundamentales», «2 · Técnico» y «Todos» (todo junto); el número azul dice cuántos hay encendidos en cada una. Pulsa el NOMBRE de un filtro para ver qué es, con un ejemplo; al pasar el ratón por él, su cifra recomendada. En el desplegable de cada filtro, al pasar el ratón por una cifra, ✎ la cambia y 🗑 la quita; «+ Añadir cifra» añade otra y «↺ Las de fábrica» vuelve a las de la app. Tus cifras se ordenan solas, se guardan en tus ajustes y valen en todas las vistas. El número rojo «−N» dice cuántos valores de los que llegan a ese piso no pasan ese filtro. «Filtros ▲» los oculta: queda una línea con los encendidos (✕ quita uno) y la tabla sube.', 'Llegan 300 valores a Fundamentales y 120 tienen ROCE menor que 25 % → «−120».']
const PESTANAS_FILTROS = [['U', 'Universo y sectores'], ['F', '1 · Fundamentales'], ['T', '2 · Técnico'], ['todos', 'Todos']]
// Una pestaña de vista: { clave (local), id (de la base, null si aún no está guardada), nombre, vista, base: { nombre, vista } | null
// (lo guardado; null si es nueva) }. Con cambios = nueva, u otro nombre u otra vista que lo guardado.
let claves = 0
export const pestanaDe = (fila) => ({ clave: ++claves, id: fila.id ?? null, nombre: fila.nombre, vista: normalizaVista(fila.vista), base: fila.id != null ? { nombre: fila.nombre, vista: normalizaVista(fila.vista) } : null })
export const conCambiosDe = (p) => !p.base || nombreLimpio(p.nombre) !== p.base.nombre || textoVista(p.vista) !== textoVista(p.base.vista)
const fechaCorta = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—'
// «Actualizar precios»: una tanda de símbolos a /api/screener-tecnico (como mucho 10; pages/api/screener-tecnico.js), con el token
// vigente. Devuelve { resultados: [{ simbolo, tecnico, guardado, error }] }.
export const TANDA_PRECIOS = 10, TANDAS_A_LA_VEZ = 2
export async function pideTecnicoDeVerdad(simbolos) {
  const r = await fetchConSesion('/api/screener-tecnico', { method: 'POST', body: JSON.stringify({ simbolos }) },
    (jwt) => ({ 'Content-Type': 'application/json', ...(jwt ? { 'x-supa-jwt': jwt } : {}) }))
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

// «Da señal de compra con…» (§11): una tanda de símbolos a /api/screener-senales (como mucho 10) con la estrategia { definition,
// params }. Devuelve { resultados: [{ simbolo, senal, error }] }.
export const TANDA_SENALES = 10, TANDAS_SENALES_A_LA_VEZ = 2
export async function pideSenalesDeVerdad(estrategia, simbolos, intervalo = null) {
  const r = await fetchConSesion('/api/screener-senales', { method: 'POST', body: JSON.stringify({ estrategia, simbolos, ...(intervalo ? { intervalo } : {}) }) },
    (jwt) => ({ 'Content-Type': 'application/json', ...(jwt ? { 'x-supa-jwt': jwt } : {}) }))
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// §352: «Oportunidades»: una tanda de símbolos (como mucho 10) a /api/screener-oportunidades. Devuelve { resultados: [{ simbolo, ultima,
// oportunidades, error }] }.
export async function pideOportunidadesDeVerdad(simbolos) {
  const r = await fetchConSesion('/api/screener-oportunidades', { method: 'POST', body: JSON.stringify({ simbolos }) },
    (jwt) => ({ 'Content-Type': 'application/json', ...(jwt ? { 'x-supa-jwt': jwt } : {}) }))
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// §353: los botones de la ficha de «Oportunidades»: una alerta «Toca el precio» en la entrada (una vez) y añadir el valor a la Watchlist.
export const creaAlertaDeVerdad = (o, ultimo) => guardarAlerta(ctxConSesion(), { ...alertaNueva(o.simbolo, o.entrada, ultimo), nota: `Oportunidades: ${SETUPS[o.setup]}, stop ${String(Math.round(o.stop * 100) / 100).replace('.', ',')}` })
export const anadeWatchlistDeVerdad = (simbolo, nombre) => anadirAWatchlist(ctxConSesion(), { simbolo, nombre })
// Las estrategias que sirven: de tarjetas y de velas diarias (fotoDe: { id, name, definition, params }).
// §399: también las semanales (se calculan con las velas elegidas en el filtro; sin elegir, las suyas).
export const estrategiasSenal = (lista) => (lista || []).filter(esDeTarjetas).map(fotoDe)
// Las velas con que se calcula: las elegidas en el filtro o las de la estrategia (sin velas por defecto, diarias).
export const velasSenal = (x, elegidas = null) => elegidas || (x && velasPorDefecto(x) === 'semanal' ? 'semanal' : 'diario')
// La clave de los resultados: el id, la regla y las velas (si cambia algo, se calcula otra vez).
export const claveSenal = (x, velas = 'diario') => x ? `${x.id}|${JSON.stringify([x.definition, x.params])}|${velas}` : null

// Un «?» con título, explicación y ejemplo (los textos del catálogo).
export const AyudaFiltro = ({ a, etiqueta, contenido, estiloBoton, soloClic }) => !a ? null : (
  <Ayuda etiqueta={etiqueta || a[0]} contenido={contenido} estiloBoton={estiloBoton} soloClic={soloClic} texto={<><b>{a[0]}</b><br/>{a[1]}{a[2] ? <><br/><span style={{ color: BA.secundario }}>Ejemplo: {a[2]}</span></> : null}{a[3] ? <><br/><span data-recomendado style={{ color: '#56d364' }}>Recomendado: {a[3]}</span></> : null}</>}/>)

const Fuente = ({ f }) => (
  <span title={f.startsWith('Yahoo') ? 'Dato de Yahoo: solo existe el de hoy (no sirve para probar en el pasado).' : 'De dónde sale el dato'}
    style={{ fontSize: 10, padding: '0 5px', borderRadius: 4, marginLeft: 4, whiteSpace: 'nowrap',
      background: f.startsWith('Yahoo') ? B.fuenteYahoo : B.fuente, color: f.startsWith('Yahoo') ? AMARILLO : B.apagado }}>{f}</span>)

// El valor de una celda de la tabla para el filtro f (ahora en lib/screener/columnas.js; se sigue exportando desde aquí).
export { textoCelda }
// El valor por el que se ordena una columna (los null, siempre al final). §21: el sector (nombre) es la columna «sec», como en
// «Custom» (antes «sector», el mismo id que el filtro «Su sector frente al SPY»: con ese filtro encendido se ordenaba por el nombre).
const valorOrden = (e, col, vista) => {
  if (col === 'simbolo') return e.simbolo || ''
  const c = COLUMNA[col]; return c ? c.orden(e, vista) : null
}
// §21: las pestañas de los resultados: «Filtros» (la tabla de siempre) y «Custom» (las columnas que eliges). «Charts», después.
const PESTANAS_RESULTADOS = [['filtros', 'Filtros', 'Sector, precio y una columna por filtro encendido'], ['custom', 'Custom', 'Las columnas que tú elijas (se guardan con la vista)'], ['charts', 'Charts', 'Un gráfico pequeño de cada valor'], ['oportunidades', 'Oportunidades', 'Los valores de la vista que han roto hoy o están a punto (base ajustada, taza con asa, pivote episódico)']]
export const AYUDA_CHARTS = ['Charts', 'Un gráfico por valor, en el orden de la tabla y con el mismo buscador. Diario = 6 meses (126 velas), Semanal = 2 años (104 velas de lunes a viernes), Mensual = 5 años (60 velas). Las EMA 200, 50 y 20 se calculan con las velas diarias guardadas (la de 200 es la misma del filtro); en una vela semanal valen lo del último día de esa semana. Al pasar el ratón, una cruz: el precio a la derecha, la fecha abajo y arriba lo de esa vela (A apertura, M máximo, m mínimo, C cierre y las EMA). Pulsa un gráfico para abrir su detalle. Los gráficos se cargan según bajas. «⚙ Cifras» elige las cifras de debajo de cada gráfico (de entrada, las de los filtros encendidos; en rojo, la que no pasa). Todo esto se guarda con la vista.', 'Si en el filtro un valor está un 12 % por encima de su EMA 200 (cierre 112, EMA 100: 112 ÷ 100 − 1 = 12 %), en el gráfico la línea naranja acaba en 100, por debajo del último cierre.']
export const AYUDA_RESULTADOS = ['Filtros y Custom', 'Los filtros deciden QUÉ valores salen; estas pestañas, CÓMO los ves. «Filtros»: sector, precio y una columna por filtro encendido. «Custom»: las columnas que tú eliges, aunque no filtres por ellas. Al cambiar de pestaña no cambian ni el orden ni el buscador.', 'Filtras por ROCE y EMA 200, pero quieres ver también el PER y la capitalización: en «Custom» los añades con «⚙ Columnas».']
export const AYUDA_CUSTOM = ['Columnas «Custom»', 'Eliges qué cifras ver. Se guardan con la vista, como los filtros. Mientras no toques nada, salen las de los filtros (sector, precio y una por filtro encendido) y cambian al encender o apagar uno; en cuanto eliges, se quedan las tuyas («Las de los filtros» vuelve a lo de antes). «⚙ Columnas» abre la lista por grupos. Arrastra una cabecera para cambiar el orden, ✕ quita la columna y pulsar la cabecera ordena. En rojo, como en «Filtros», la cifra de un filtro encendido que no pasa.', 'Con 8 columnas y la pantalla estrecha, sale una barra para moverte a la derecha.']

// inicial (para las comprobaciones, scripts/comprobaciones/screener.js): { empresas, vistas (pestañas), iv, piso, busca, verNo, orden,
// pregunta }; con inicial.empresas no se lee la base (ni las vistas). salida: la guardia de «cambios sin guardar» al salir de la
// pantalla (pages/index.js, como en Tesis): salida.current(seguir) → true si ha preguntado. onIrAValor(símbolo, pantalla): abre la ficha
// de Fundamentals ('fundamentals') o el gráfico ('watchlist') de un valor. onListaGuardada(): avisa a la app para releer la Watchlist.
// visible: la app la deja montada al ir a otra pantalla (pages/index.js) y la oculta; oculta, Esc no cierra el cajón.
// refs (inicial.refs): el técnico de SPY y de los ETF de sectores. pideTecnico(símbolos): una tanda de «Actualizar precios» (en las
// comprobaciones, una falsa).
export function guardaCifrasEnAjustes(n) { try { saveSettingsRemote({ ...(loadSettings() || {}), screenerCifras: n }) } catch (_) {} }
export default function ScreenerPanel({ onAvisarVista = null, tema = 'oscuro', guardaCifras = guardaCifrasEnAjustes, inicial = {}, salida = null, onIrAValor = null, onListaGuardada = null, visible = true, pideTecnico = pideTecnicoDeVerdad, estrategias = [], pideSenales = pideSenalesDeVerdad, pideOportunidades = pideOportunidadesDeVerdad, creaAlerta = creaAlertaDeVerdad, anadeWatchlist = anadeWatchlistDeVerdad, onAbrirTesis = null, abrirVista = null, onVistaAbierta = null }) {
  const [estado, setEstado] = useState(() => inicial.empresas ? { cargando: false, error: null, empresas: inicial.empresas } : { cargando: true, error: null, empresas: [] })
  const [refs, setRefs] = useState(inicial.refs || {})
  const [act, setAct] = useState(inicial.act || null)   // «Actualizar precios»: { hechos, total, fallos: [símbolo], fin, parado }
  const paraRef = useRef(false)
  // «Da señal de compra con…»: senales = { clave de la estrategia: { símbolo: { senal, error } } } (en memoria; se vacía al actualizar
  // los precios). calcSenal: { clave, hechos, total } mientras se calcula.
  const [senales, setSenales] = useState(inicial.senales || {})
  const [calcSenal, setCalcSenal] = useState(null)
  const enCursoSenal = useRef(new Set())
  const [vistasLeidas, setVistasLeidas] = useState(!!inicial.vistas || !!inicial.empresas)
  const [enlacesTesis, setEnlacesTesis] = useState(inicial.tesis || [])
  const [avisoVista, setAvisoVista] = useState(null)
  const [vistas, setVistas] = useState(() => inicial.vistas || VISTAS_EJEMPLO.map(v => pestanaDe({ nombre: v.nombre, vista: copia(v.vista) })))
  const [vistasError, setVistasError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [pregunta, setPregunta] = useState(inicial.pregunta || null)   // { tipo: 'salir', accion } | { tipo: 'borrar' }
  const [menuNueva, setMenuNueva] = useState(false)
  const [detalle, setDetalle] = useState(inicial.detalle || null)   // símbolo del cajón abierto
  const [lista, setLista] = useState(inicial.lista || null)   // ventana «Guardar como lista»: { nombre, error, guardando }
  const [hecho, setHecho] = useState(null)   // texto tras guardar una lista
  const [panelOculto, setPanelOculto] = useState(!!inicial.panelOculto)
  // §21: la pestaña de los resultados ('filtros' o 'custom'; se recuerda en el navegador), la ventana «⚙ Columnas» y el arrastre.
  const [resultados, setResultados] = useState(inicial.resultados || 'filtros')
  useEffect(() => { try { const r = localStorage.getItem('screener.resultados'); if (!inicial.empresas && (r === 'filtros' || r === 'custom' || r === 'charts' || r === 'oportunidades')) setResultados(r) } catch (_) {} }, [])
  const ponResultados = (x) => { setResultados(x); setMenuCols(false); try { localStorage.setItem('screener.resultados', x) } catch (_) {} }
  const [menuCols, setMenuCols] = useState(!!inicial.menuCols)
  const [arrastra, setArrastra] = useState(null), [sobre, setSobre] = useState(null)
  // §22: las velas de los gráficos de «Charts» (símbolo → { velas } | { cargando } | { error }); se vacía tras «Actualizar precios».
  const velasCache = useRef(new Map(Object.entries(inicial.velas || {}).map(([s, v]) => [s, { velas: v }])))
  const [cacheN, setCacheN] = useState(0)
  // §352: lo calculado en «Oportunidades» (símbolo → { ultima, oportunidades, error }); se vacía tras «Actualizar precios».
  const oporCache = useRef(new Map(Object.entries(inicial.oportunidades || {})))
  useEffect(() => { try { if (!inicial.empresas && localStorage.getItem('screener.panelOculto') === '1') setPanelOculto(true) } catch (_) {} }, [])
  const ponPanelOculto = (x) => { setPanelOculto(x); try { localStorage.setItem('screener.panelOculto', x ? '1' : '0') } catch (_) {} }
  const [iv, setIv] = useState(inicial.iv || 0)
  const [piso, setPiso] = useState(inicial.piso || 'F')   // pestaña de los filtros: 'U' (universo y sectores), 'F', 'T' o 'todos'
  // §17: tus cifras de cada filtro (settings.screenerCifras = { id: [[op, cifra], …] }; sin entrada, las de fábrica). Se leen de tus
  // ajustes cada vez que se entra en la pantalla y se guardan en ellos (navegador + tu cuenta) al cambiarlas.
  const [cifras, setCifras] = useState(inicial.cifras || {})
  useEffect(() => { if (!inicial.empresas && visible) { try { setCifras(loadSettings()?.screenerCifras || {}) } catch (_) {} } }, [visible])
  const ponLista = (f, nueva) => setCifras(cs => {
    const n = { ...cs }; if (nueva) n[f.id] = nueva; else delete n[f.id]
    guardaCifras(n); return n })
  const [editaNombre, setEditaNombre] = useState(false)   // cambiando el nombre de la vista (✎ o doble clic en su pestaña)
  const nombreRef = useRef(null)
  useEffect(() => { if (editaNombre) { nombreRef.current?.focus?.(); nombreRef.current?.select?.() } }, [editaNombre])
  const [busca, setBusca] = useState(inicial.busca || '')
  const [verNo, setVerNo] = useState(!!inicial.verNo)
  const [orden, setOrden] = useState(inicial.orden || { col: null, dir: 1 })

  useEffect(() => {
    let vivo = true
    if (inicial.empresas) return
    if (!hayConfigSupabase()) { setEstado({ cargando: false, error: 'La app no tiene conexión con la base de datos.', empresas: [] }); return }
    leerFilasEmpresas(ctxConSesion())
      .then(filas => { if (vivo) setEstado({ cargando: false, error: null, empresas: empresasDeFilas(filas) }) })
      .catch(e => { if (vivo) setEstado({ cargando: false, error: e.message, empresas: [] }) })
    leerReferencias(ctxConSesion()).then(r => { if (vivo) setRefs(r) }).catch(() => {})
    // Las vistas guardadas; la primera vez (ninguna), se crean las 3 de ejemplo.
    const ctx = ctxConSesion()
    listarVistas(ctx)
      .then(l => l && l.length ? l : creaEjemplos(ctx))
      .then(l => { if (vivo) { setVistas(l.map(pestanaDe)); setIv(0); setVistasLeidas(true) } })
      .catch(e => { if (vivo) { setVistasError(`${e.message} Las vistas de ejemplo funcionan, pero no se pueden guardar.`); setVistasLeidas(true) } })
    return () => { vivo = false }
  }, [])
  // §13: las tesis que enlazan cada vista («💡 …» junto al nombre). Se leen cada vez que se entra en la pantalla (una tesis puede
  // haber cambiado mientras tanto). Solo se lee.
  useEffect(() => {
    if (inicial.empresas || !visible || !hayConfigSupabase()) return
    let vivo = true
    listarEnlacesTesis(ctxConSesion()).then(xs => { if (vivo) setEnlacesTesis(xs || []) }).catch(() => {})
    return () => { vivo = false }
  }, [visible])
  // §13: abrir una vista por su id (desde «Relacionado» de una tesis), cuando ya están leídas. Con cambios sin guardar en otra
  // vista, la ventana de siempre. Si ya no existe, lo dice.
  useEffect(() => {
    if (!abrirVista || !vistasLeidas) return
    onVistaAbierta?.()
    const i = vistas.findIndex(v => v.id != null && String(v.id) === String(abrirVista.id))
    if (i < 0) { setAvisoVista('Esa vista del screener ya no existe (se ha borrado).'); return }
    setAvisoVista(null)
    if (i !== iv) conGuardia(() => setIv(i))
  }, [abrirVista?.n, vistasLeidas])

  const actual = vistas[Math.min(iv, vistas.length - 1)]
  useEffect(() => { setEditaNombre(false) }, [iv, vistas.length])
  const conCambios = conCambiosDe(actual)
  // Guardia al salir de la pantalla con cambios (como en Tesis).
  const conCambiosRef = useRef(conCambios); conCambiosRef.current = conCambios
  useEffect(() => { if (salida) salida.current = (seguir) => { if (!conCambiosRef.current) return false; setPregunta({ tipo: 'salir', accion: seguir }); return true } })
  useEffect(() => () => { if (salida) salida.current = null }, [])

  // Esc cierra la ventana «⚙ Columnas».
  useEffect(() => {
    if (!menuCols || !visible || typeof window === 'undefined') return
    const k = (e) => { if (e.key === 'Escape') setMenuCols(false) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [menuCols, visible])
  // Esc cierra el cajón.
  useEffect(() => {
    if (!detalle || !visible || typeof window === 'undefined') return
    const k = (e) => { if (e.key === 'Escape') setDetalle(null) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [detalle, visible])
  const guardaLista = async () => {
    setLista(l => ({ ...l, guardando: true, error: null }))
    try {
      const r = await guardarComoLista(ctxConSesion(), { nombre: lista.nombre, empresas: ev.f2 })
      setLista(null)
      setHecho(`✓ Lista «${r.lista.name}» guardada con ${r.total} valores${r.nuevos ? ` (${r.nuevos} nuevos en la Watchlist, en el grupo «Screener»)` : ''}. Ya la puedes usar en «Una lista» del plan.`)
      onListaGuardada?.()
    } catch (e) { setLista(l => ({ ...l, guardando: false, error: e.message })) }
  }
  const ponPestana = (cambio) => setVistas(vs => vs.map((p, i) => i === iv ? { ...p, ...cambio } : p))
  const guarda = async () => {
    if (guardando) return false
    setGuardando(true); setVistasError(null)
    try {
      const ctx = ctxConSesion(), p = actual, posicion = iv
      const fila = p.id == null ? await crearVista(ctx, { nombre: p.nombre, vista: p.vista, posicion }) : await cambiarVista(ctx, p.id, { nombre: p.nombre, vista: p.vista, posicion })
      setVistas(vs => vs.map(x => x.clave === p.clave ? { ...pestanaDe(fila), clave: p.clave } : x))
      return true
    } catch (e) { setVistasError(e.message); return false } finally { setGuardando(false) }
  }
  // Descartar: vuelve a lo guardado; una nueva sin guardar se quita.
  const descarta = () => {
    if (!actual.base) {
      setVistas(vs => { const r = vs.filter(x => x.clave !== actual.clave); return r.length ? r : [pestanaDe({ nombre: 'Vista nueva', vista: vistaNueva() })] })
      setIv(i => Math.max(0, i - 1)); return
    }
    ponPestana({ nombre: actual.base.nombre, vista: copia(actual.base.vista) })
  }
  // Pasar a otra pestaña (o crear otra) con la pregunta si hay cambios.
  const conGuardia = (accion) => { if (conCambios) setPregunta({ tipo: 'salir', accion }); else accion() }
  const nueva = (desde) => {
    setMenuNueva(false)
    const p = desde === 'copia' ? pestanaDe({ nombre: `${nombreLimpio(actual.nombre)} (copia)`, vista: copia(actual.vista) }) : pestanaDe({ nombre: 'Vista nueva', vista: vistaNueva() })
    conGuardia(() => { setVistas(vs => [...vs, p]); setIv(n => vistas.length) })
  }
  const borra = async () => {
    setPregunta(null)
    try {
      if (actual.id != null) await borrarVista(ctxConSesion(), actual.id)
      setVistas(vs => { const r = vs.filter(x => x.clave !== actual.clave); return r.length ? r : [pestanaDe({ nombre: 'Vista nueva', vista: vistaNueva() })] })
      setIv(i => Math.max(0, i - 1))
    } catch (e) { setVistasError(e.message) }
  }

  const vista = normalizaVista(actual.vista)
  const cambia = (fn) => setVistas(vs => vs.map((v, i) => i === iv ? { ...v, vista: fn(normalizaVista(v.vista)) } : v))
  const cambiaFiltro = (id, cambio) => cambia(v => ({ ...v, filtros: { ...v.filtros, [id]: { ...v.filtros[id], ...cambio } } }))
  const conSenal = vista.filtros.senal
  const estSenales = useMemo(() => estrategiasSenal(estrategias), [estrategias])
  const estSenal = conSenal?.estrategia != null ? estSenales.find(x => String(x.id) === String(conSenal.estrategia)) || null : null
  const velasSen = velasSenal(estSenal, conSenal?.velas)
  const clave = claveSenal(estSenal, velasSen)
  const [textoSenal, setTextoSenal] = useState(conSenal?.on ? estSenal?.name || '' : '')
  useEffect(() => { setTextoSenal(conSenal?.on ? estSenal?.name || '' : '') }, [estSenal?.id, !!conSenal?.on])   // al cambiar de vista, de estrategia o al apagarlo
  const mapa = clave ? senales[clave] : null
  const tecnicas = useMemo(() => conTecnico(estado.empresas, refs), [estado.empresas, refs])
  const enElUniverso = useMemo(() => estado.empresas.filter(e => enUniverso(e, vista)), [estado.empresas, JSON.stringify(vista.universo)])
  const empresas = useMemo(() => tecnicas.map(e => { const x = mapa?.[e.simbolo]; return x ? { ...e, senal: x.senal || null, senalError: x.error || null } : e }), [tecnicas, mapa])
  const ev = useMemo(() => evaluaVista(empresas, vista), [empresas, JSON.stringify(vista)])
  // Se calcula sola, solo para los que pasan los fundamentales y aún no tienen resultado con esta estrategia, con el filtro
  // encendido y la pantalla visible (medio segundo después del último cambio). Al cambiar de estrategia, las tandas pendientes
  // de la anterior no se piden.
  const faltanSenal = conSenal?.on && clave && visible ? ev.f1.map(e => e.simbolo).filter(sy => !(mapa && sy in mapa)) : []
  const claveFaltan = faltanSenal.join(',')
  const claveRef = useRef(clave); claveRef.current = clave
  useEffect(() => {
    if (!faltanSenal.length || !estSenal) return
    const t = setTimeout(async () => {
      const k = clave, est = { definition: estSenal.definition, params: estSenal.params }
      const lista = faltanSenal.filter(sy => !enCursoSenal.current.has(k + '|' + sy))
      if (!lista.length) return
      lista.forEach(sy => enCursoSenal.current.add(k + '|' + sy))
      const tandas = []; for (let i = 0; i < lista.length; i += TANDA_SENALES) tandas.push(lista.slice(i, i + TANDA_SENALES))
      let hechos = 0
      setCalcSenal({ clave: k, hechos: 0, total: lista.length })
      const una = async (tanda) => {
        let res
        try { res = (await pideSenales(est, tanda, velasSen)).resultados || [] } catch (e) { res = tanda.map(simbolo => ({ simbolo, senal: null, error: e?.message || 'fallo' })) }
        const nuevos = Object.fromEntries(res.map(x => [x.simbolo, { senal: x.senal || null, error: x.error || null }]))
        setSenales(sn => ({ ...sn, [k]: { ...(sn[k] || {}), ...nuevos } }))
        hechos += tanda.length
        setCalcSenal(c => c && c.clave === k ? { ...c, hechos } : c)
      }
      let i = 0
      const hilo = async () => { while (i < tandas.length && claveRef.current === k) await una(tandas[i++]) }
      await Promise.all(Array.from({ length: TANDAS_SENALES_A_LA_VEZ }, hilo))
      lista.forEach(sy => enCursoSenal.current.delete(k + '|' + sy))
      setCalcSenal(c => c && c.clave === k ? null : c)
    }, 500)
    return () => clearTimeout(t)
  }, [clave, claveFaltan])
  const mapaVals = mapa ? Object.values(mapa) : []
  const ultimaSenal = mapaVals.reduce((m, x) => x.senal?.ultima && (!m || x.senal.ultima > m) ? x.senal.ultima : m, null)
  const sinCalcularSenal = mapaVals.filter(x => x.error).length
  const encendidos = FILTROS.filter(f => !f.proximamente && vista.filtros[f.id]?.on)
  const fecha = fechaDatos(estado.empresas)
  const fechaPrecios = fechaTecnico(estado.empresas)
  const viejos = avisoDatosViejos({ cuentas: fecha, precios: fechaPrecios, peg: estado.empresas.reduce((m, e) => (e.pegFecha && (!m || e.pegFecha > m) ? e.pegFecha : m), null) })
  const sinPrecios = estado.empresas.filter(e => !e.tecnico).length
  const mercado = refs[MERCADO] ? cifrasTecnicas(refs[MERCADO]).emaDist : null

  // «Actualizar precios»: primero el SPY y los ETF de sectores, luego todas las empresas, por tandas (TANDAS_A_LA_VEZ a la vez).
  // Cada tanda que llega se aplica ya (la tabla cambia mientras tanto). «Parar» deja de pedir tandas nuevas.
  const actualizaPrecios = async () => {
    if (act && !act.fin) return
    paraRef.current = false
    const todos = [...new Set([...REFERENCIAS_TECNICO, ...estado.empresas.map(e => e.simbolo)])]
    const tandas = []; for (let i = 0; i < todos.length; i += TANDA_PRECIOS) tandas.push(todos.slice(i, i + TANDA_PRECIOS))
    let hechos = 0; const fallos = []
    setAct({ hechos: 0, total: todos.length, fallos: [], fin: false, parado: false })
    const una = async (tanda) => {
      let res
      try { res = (await pideTecnico(tanda)).resultados || [] } catch (_) { res = tanda.map(simbolo => ({ simbolo, tecnico: null, error: 'fallo' })) }
      const nuevos = {}
      for (const x of res) { if (x.tecnico) nuevos[x.simbolo] = x.tecnico; else fallos.push(x.simbolo) }
      const deRef = Object.fromEntries(Object.entries(nuevos).filter(([k]) => REFERENCIAS_TECNICO.includes(k)))
      if (Object.keys(deRef).length) setRefs(r => ({ ...r, ...deRef }))
      setEstado(st => ({ ...st, empresas: st.empresas.map(e => nuevos[e.simbolo] ? { ...e, tecnico: nuevos[e.simbolo] } : e) }))
      hechos += tanda.length
      setAct(a => ({ ...a, hechos, fallos: [...fallos] }))
    }
    let i = 0
    const hilo = async () => { while (i < tandas.length && !paraRef.current) { const t = tandas[i++]; await una(t) } }
    await Promise.all(Array.from({ length: TANDAS_A_LA_VEZ }, hilo))
    setAct(a => ({ ...a, fin: true, parado: paraRef.current }))
    setSenales({})   // con precios nuevos, las señales se calculan otra vez
    velasCache.current = new Map(); oporCache.current = new Map(); setCacheN(x => x + 1)   // y los gráficos y las oportunidades se piden otra vez
  }

  const filas = useMemo(() => {
    const q = sinTildes(busca.trim().toLowerCase())
    let l = (verNo ? ev.universo : ev.f2).filter(e => !q || sinTildes(`${e.simbolo} ${e.nombre || ''} ${e.sector || ''}`.toLowerCase()).includes(q))
    if (orden.col) {
      l = [...l].sort((a, b) => {
        const x = valorOrden(a, orden.col, vista), y = valorOrden(b, orden.col, vista)
        if (x == null && y == null) return 0
        if (x == null) return 1
        if (y == null) return -1
        return (x > y ? 1 : x < y ? -1 : 0) * orden.dir
      })
    }
    return l
  }, [ev, busca, verNo, orden, vista.pegRazonable])

  const ordena = (col) => setOrden(o => o.col === col ? { col, dir: -o.dir } : { col, dir: col === 'simbolo' || COLUMNA[col]?.izquierda ? 1 : -1 })
  const exigido = (e) => exigidoDe(e, vista)
  // §21: las columnas de «Custom» (las de la vista o, si no tiene, las de los filtros) y cambiarlas (null = las de los filtros).
  const colsCustom = columnasDe(vista)
  const ponColumnas = (lista) => cambia(v => ({ ...v, columnas: lista }))
  // §22: los ajustes de «Charts» (vista.charts) y sus cifras (null = las de los filtros encendidos).
  const ch = vista.charts
  const cifrasCharts = Array.isArray(ch.cifras) ? ch.cifras.filter(id => COLUMNA[id]) : encendidos.map(f => f.id)
  const ponCharts = (cambio) => cambia(v => ({ ...v, charts: { ...v.charts, ...cambio } }))
  const ponCifras = (lista) => ponCharts({ cifras: lista })
  const leeVelas = inicial.leeVelas || ((s, desde) => leerVelasGrafico(ctxConSesion(), s, undefined, desde))
  const segmento = (k, valor, opciones, titulo) => (
    <span data-segmento={k} title={titulo} style={{ display: 'inline-flex', border: `1px solid ${B.borde}`, borderRadius: 6, overflow: 'hidden' }}>
      {opciones.map(([v, tx, tip], i) => { const on = valor === v
        return <button key={v} data-opcion-charts={k + ':' + v} data-on={on ? '1' : '0'} title={tip} onClick={() => ponCharts({ [k]: v })}
          style={{ fontFamily: B.letra, fontSize: 13, padding: '2px 9px', border: 'none', borderLeft: i ? `1px solid ${B.borde}` : 'none', cursor: 'pointer',
            background: on ? B.sel : 'transparent', color: on ? B.titulo : B.secundario, fontWeight: on ? 700 : 400 }}>{tx}</button> })}
    </span>)
  // La ventana de casillas por grupos: la de «⚙ Columnas» (Custom) y la de «⚙ Cifras» (Charts).
  const menuGrupos = (lista, pon, nota, deFiltrosTip) => <>
    <div data-fuera-columnas onClick={() => setMenuCols(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }}/>
    <div data-menu-columnas style={{ position: 'absolute', right: 8, top: '100%', marginTop: 2, zIndex: 41, width: 700, maxWidth: 'calc(100% - 16px)', background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: 8, padding: 10, boxShadow: `0 10px 28px ${B.sombra}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px 14px' }}>
        {GRUPOS_COLUMNAS.map(([g, l]) => <div key={g} data-grupo-columnas={g}>
          <div style={{ color: B.secundario, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>{g}</div>
          {l.map(c => <label key={c.id} title={c.filtro ? c.filtro.nombre : undefined} style={{ ...etiqueta, display: 'flex', gap: 6, alignItems: 'center', padding: '2px 0', cursor: 'pointer' }}>
            <input type="checkbox" data-columna={c.id} checked={lista.includes(c.id)} onChange={e => pon(conColumna(lista, c.id, e.target.checked))}/>{c.titulo}</label>)}
        </div>)}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, paddingTop: 8, borderTop: `1px solid ${B.borde}` }}>
        <button data-columnas-todas onClick={() => pon(COLUMNAS.map(c => c.id))} style={{ ...S.boton, padding: '3px 10px', fontSize: 13 }}>Todas</button>
        <button data-columnas-ninguna onClick={() => pon([])} style={{ ...S.boton, padding: '3px 10px', fontSize: 13 }}>Ninguna</button>
        <button data-columnas-filtros onClick={() => pon(null)} title={deFiltrosTip} style={{ ...S.boton, padding: '3px 10px', fontSize: 13 }}>Las de los filtros</button>
        <span style={{ flex: 1 }}/>
        <span style={S.apagado}>{nota}</span>
        <button data-columnas-hecho onClick={() => setMenuCols(false)} style={{ ...S.botonVerde, padding: '3px 12px', fontSize: 13 }}>Hecho</button>
      </div>
    </div></>

  const caja = { fontFamily: B.letra, fontSize: 13, background: B.caja, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: 6, padding: '3px 6px' }
  const etiqueta = { fontFamily: B.letra, fontSize: 13, color: B.texto, textTransform: 'none', letterSpacing: 0, fontWeight: 400, flexDirection: 'row' }   // la app pone a todo «label» columna y letra mono
  const cel = { padding: '5px 8px', borderBottom: `1px solid ${B.borde}`, whiteSpace: 'nowrap', textAlign: 'right' }
  const celdaRejilla = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 148px 30px', alignItems: 'center', gap: 6, minHeight: 28 }
  const encendido = { borderColor: B.selBorde, background: B.sel, color: B.titulo, fontWeight: 600 }
  // §15: lo de los filtros arriba (la rejilla como Finviz, decidida por Sergi el 11/11 con el boceto bocetos/screener-arriba.html).
  const pestana = { fontFamily: B.letra, fontSize: 13, padding: '5px 12px', borderRadius: '7px 7px 0 0', border: `1px solid ${B.borde}`, borderBottom: 'none', background: B.tarjeta, cursor: 'pointer', whiteSpace: 'nowrap' }
  const embudoN = { fontSize: 15, fontWeight: 700, color: B.titulo }
  const chipResumen = { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 9px', border: `1px solid ${B.borde}`, borderRadius: 999, background: B.cabecera, color: B.texto }
  const equis = { cursor: 'pointer', color: B.secundario, marginLeft: 2 }
  // §18: el tooltip de cada número del embudo dice por qué no se ven los demás: cuántos se quedan fuera y lo que quita cada filtro
  // encendido de ese piso (mirándolo solo a él, como el «−N»; uno puede fallar varios, así que no suman exactamente).
  const explicaEmbudo = (i) => {
    const n = (x) => x.toLocaleString('es-ES')
    if (i === 0) {
      const sinSector = ev.universo.length + ev.quitadosSector
      return `Universo elegido (${[vista.universo.sp500 && 'S&P 500', vista.universo.ndx && 'Nasdaq-100', vista.universo.listas && 'tus listas'].filter(Boolean).join(' + ') || 'nada marcado'}): ${n(sinSector)} empresas`
        + (ev.quitadosSector ? `; se quitan ${n(ev.quitadosSector)} de los sectores quitados → quedan ${n(ev.universo.length)}.` : '.') + ' Se cambia en «Universo y sectores».'
    }
    const piso = i === 1 ? 'F' : 'T', base = i === 1 ? ev.universo : ev.f1, pasan = i === 1 ? ev.f1 : ev.f2
    const fs = encendidos.filter(f => f.piso === piso), nombre = i === 1 ? 'Fundamentales' : 'Técnico'
    if (!fs.length) return `Ningún filtro de ${nombre} encendido: pasan los ${n(base.length)} que llegan.`
    const lista = fs.map(f => `${f.columna || f.nombre} −${n(ev.cuantos[f.id] || 0)}`).join(' · ')
    return `Llegan ${n(base.length)} y pasan ${n(pasan.length)}: ${n(base.length - pasan.length)} no pasan algún filtro de ${nombre}. Lo que quita cada uno (mirándolo solo a él; uno puede fallar varios): ${lista}.`
  }
  const cuentaPestana = (k) => k === 'U' ? vista.sectoresFuera.length
    : k === 'todos' ? vista.sectoresFuera.length + encendidos.length : encendidos.filter(f => f.piso === k).length
  const desplegable = { ...caja, width: 148, padding: '2px 4px', fontSize: 13 }
  // El nombre de un filtro: pulsarlo abre su «?» (no se abre al pasar el ratón). Al pasar el ratón, su cifra recomendada (pedido por
  // Sergi el 11/11).
  const nombreFiltro = (f, on, texto) => f.ayuda
    ? <span data-recomendado-filtro={f.id} title={f.ayuda[3] ? `Recomendado: ${f.ayuda[3]} Pulsa para ver qué es.` : 'Pulsa para ver qué es.'}><AyudaFiltro a={f.ayuda} contenido={texto} soloClic estiloBoton={{ background: 'none', border: 'none', borderBottom: `1px dotted ${B.apagado}`, padding: 0, fontFamily: B.letra, fontSize: 13, lineHeight: 1.15,
        color: on ? B.titulo : B.secundario, fontWeight: on ? 600 : 400, cursor: 'help', textAlign: 'right' }}/></span>
    : <span style={{ color: B.secundario }}>{texto}</span>
  const celdaFiltro = (f) => {
    const c = vista.filtros[f.id], on = !!c?.on, n = ev.cuantos[f.id]
    if (f.proximamente) return (
      <div key={f.id} data-filtro={f.id} title="Por decidir" style={{ ...celdaRejilla, opacity: 0.4 }}>
        <span style={{ textAlign: 'right', color: B.secundario, lineHeight: 1.15 }}>{f.nombre}</span>
        <select data-opcion={f.id} disabled style={desplegable}><option>Cualquiera</option></select><span/></div>)
    const cuenta = <span data-cuenta={f.id} title={on && n ? `${AYUDAS.cuenta[1]} Ejemplo: ${AYUDAS.cuenta[2]}` : undefined} style={{ textAlign: 'right', color: ROJO, fontSize: 12, fontWeight: 700 }}>{on && n ? '−' + n : ''}</span>
    // §487: el filtro de tu estrategia, en UNA fila propia debajo de la rejilla; «en las últimas» y «con velas», solo con una elegida.
    if (f.conEstrategia) return (
      <div key={f.id} data-filtro={f.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <b style={{ color: B.secundario, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tus estrategias</b>
        {nombreFiltro(f, on, 'Da señal de compra con')}
        {estSenales.length
          ? <span data-estrategia-senal title={estSenal ? estSenal.name : 'Escribe para buscar; vacía (✕) = cualquiera (el filtro se apaga)'}>
              <BuscadorEstrategia grupos={[{ titulo: '', estrategias: estSenales }]} texto={textoSenal} placeholder="Cualquiera"
                onTexto={t => { setTextoSenal(t); if (!t && on) cambiaFiltro(f.id, { on: false }) }} elegida={on ? c.estrategia : null}
                onElige={x => cambiaFiltro(f.id, { on: true, estrategia: String(x.id), velas: null })} etiqueta="Da señal de compra con" dato="estrategia-senal" style={{ width: 260 }}/></span>
          : <span style={S.apagado} title="No tienes estrategias de tarjetas">(sin estrategias)</span>}
        {on && c.estrategia != null && <span data-filtro={f.id + '-velas'} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>en las últimas
        <select data-velas-senal value={opcionElegida(f, { ...c, on: true }) >= 0 ? String(opcionElegida(f, { ...c, on: true })) : 'tuya'} 
          onChange={e => { const o = opcionesDe(f)[Number(e.target.value)]; if (o) cambiaFiltro(f.id, { valor: o.valor }) }} style={desplegable}>
          {opcionesDe(f).map((o, k) => <option key={k} value={String(k)}>{o.texto}</option>)}
          {opcionElegida(f, { ...c, on: true }) < 0 && <option value="tuya">{textoCondicion(f, f.op, c.valor)}</option>}
        </select></span>}
        {on && estSenal && <span data-filtro={f.id + '-con-velas'} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <span title="★ = las velas por defecto de la estrategia; en ámbar, otras. Con semanales, solo semanas ya cerradas.">con velas</span>
          <FilaVelas mini valor={velasSen} porDefecto={velasPorDefecto(estSenal)} nombre={estSenal.name || ''} data="velas-filtro-senal"
            onCambia={k => cambiaFiltro(f.id, { velas: k === velasSenal(estSenal) ? null : k })}/></span>}
        {cuenta}
      </div>)
    const celda = (
      <div key={f.id} data-filtro={f.id} style={celdaRejilla}>
        <span style={{ textAlign: 'right', lineHeight: 1.15 }}>{nombreFiltro(f, on, f.nombre)}{f.fuente?.startsWith('Yahoo') && <Fuente f={f.fuente}/>}</span>
        <ScreenerCifras f={f} c={c} lista={cifrasDe(f, cifras)} estilo={{ ...desplegable, ...(on ? encendido : {}) }} abiertoInicial={inicial.abierto === f.id}
          onElige={x => cambiaFiltro(f.id, x ? { on: true, op: x[0], valor: x[1] } : { on: false })} onLista={l => ponLista(f, l)}/>
        {cuenta}
      </div>)
    if (!f.extra) return celda
    // §40: la segunda casilla (p. ej. «… si el SPY cae al menos [3] %»): se escribe y se guarda con la vista; vacía o no válida, la de
    // por defecto al salir de la casilla.
    const x = c?.[f.extra.clave]
    return [celda,
      <div key={f.id + '-extra'} data-filtro={f.id + '-extra'} style={{ ...celdaRejilla, opacity: on ? 1 : 0.6 }}>
        <span style={{ textAlign: 'right', color: on ? B.titulo : B.secundario, lineHeight: 1.15 }}>{f.extra.texto}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <input data-extra-filtro={f.id} type="text" inputMode="decimal" value={x == null ? '' : String(x).replace('.', ',')}
            title={`Si el SPY cae menos de esto desde su último máximo, el mercado no está en corrección y este filtro no deja pasar a ninguno (por defecto, ${f.extra.defecto} %).`}
            onChange={e => { const t = e.target.value.replace(',', '.').trim(); const n = Number(t); cambiaFiltro(f.id, { [f.extra.clave]: t === '' ? '' : Number.isFinite(n) && n >= 0 ? n : x }) }}
            onBlur={() => { if (x === '' || x == null) cambiaFiltro(f.id, { [f.extra.clave]: f.extra.defecto }) }}
            style={{ ...caja, width: 56, padding: '2px 4px', fontSize: 13, textAlign: 'right' }}/>
          <span style={{ color: B.secundario }}>{f.extra.unidad}</span>
        </span>
        <span/>
      </div>]
  }
  // La rejilla: 5 columnas, todas las casillas iguales, que se rellenan columna a columna en el orden del catálogo (así los de un
  // mismo grupo quedan juntos).
  const rejilla = (pisos) => {
    const celdas = FILTROS.filter(f => pisos.includes(f.piso) && !f.conEstrategia).flatMap(f => [].concat(celdaFiltro(f)))
    const filas = Math.max(1, Math.ceil(celdas.length / 5))
    return <div data-rejilla style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: `repeat(${filas}, auto)`, gridAutoColumns: 'minmax(0, 1fr)', columnGap: 16, rowGap: 4, padding: '4px 0' }}>{celdas}</div>
  }
  const universoYSectores = (
    <div data-universo-sectores style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', padding: '4px 0 8px' }}>
      <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <b style={{ color: B.secundario, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Universo</b>
        {[['sp500', 'S&P 500'], ['ndx', 'Nasdaq-100'], ['listas', 'Tus listas']].map(([k, t]) => (
          <label key={k} style={{ ...etiqueta, display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer' }}>
            <input type="checkbox" data-universo={k} checked={!!vista.universo[k]} onChange={e => cambia(v => ({ ...v, universo: { ...v.universo, [k]: e.target.checked } }))}/>{t}
          </label>))}
      </span>
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <b style={{ color: B.secundario, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Sectores</b><AyudaFiltro a={AYUDAS.sectores}/>
        {/* §19: los 11 sectores; marcados los que se miran, desmarcados y en gris (sin tachar, pedido por Sergi) los que se quitan (lo guardado sigue siendo
            sectoresFuera). Al lado, cuántas empresas tiene en el universo elegido; en el tooltip, por qué se recomienda quitar los 5. */}
        {SECTORES.map(s => { const dentro = !vista.sectoresFuera.includes(s), n = enElUniverso.filter(e => e.sector === s).length
          const porQue = POR_QUE_FUERA[s]
          return <label key={s} data-sector={s} data-dentro={dentro ? '1' : '0'}
            title={(porQue ? `Recomendado: quitarlo. ${porQue}` : 'Se mira normalmente.') + (dentro ? ' Pulsa para quitarlo.' : ' Pulsa para volver a mirarlo.')}
            style={{ ...etiqueta, ...S.chip('neutro'), cursor: 'pointer', fontWeight: 400, opacity: dentro ? 1 : 0.45 }}>
            <input type="checkbox" checked={dentro} style={{ margin: '0 4px 0 0', verticalAlign: 'middle' }}
              onChange={e => cambia(v => ({ ...v, sectoresFuera: e.target.checked ? v.sectoresFuera.filter(x => x !== s) : [...v.sectoresFuera, s] }))}/>{s} <span style={{ color: B.apagado }}>{n}</span></label> })}
      </span>
    </div>)

  return (
    <div data-screener data-tema={tema} style={{ ...varsTema(tema), colorScheme: tema === 'claro' ? 'light' : 'dark', ...S.pagina, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
      <style>{CSS_TABLA}</style>
      {/* §15: las vistas en UNA línea: pestañas a la izquierda (la activa con su nombre editable: ✎ o doble clic) y sus botones a la derecha */}
      <div data-vistas style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'flex-end', borderBottom: `1px solid ${B.borde}` }}>
        {vistas.map((v, i) => i === iv ? (
          <span key={v.clave} data-pestana-vista={i} data-activa="" title="Doble clic o ✎ para cambiar el nombre" onDoubleClick={() => setEditaNombre(true)}
            style={{ ...pestana, display: 'inline-flex', alignItems: 'center', gap: 4, background: B.cabecera, borderColor: B.selBorde, padding: '3px 8px' }}>
            <input ref={nombreRef} data-nombre-vista value={actual.nombre} readOnly={!editaNombre} maxLength={200} size={Math.max(6, Math.min(40, (actual.nombre || '').length + 1))}
              title={editaNombre ? 'Nombre de la vista (Enter para terminar)' : 'Doble clic o ✎ para cambiar el nombre'}
              onChange={e => ponPestana({ nombre: e.target.value })} onBlur={() => setEditaNombre(false)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') { setEditaNombre(false); e.currentTarget.blur() } }}
              style={{ fontFamily: B.letra, fontSize: 13, fontWeight: 700, color: B.titulo, background: editaNombre ? B.caja : 'transparent', border: `1px solid ${editaNombre ? B.selBorde : 'transparent'}`,
                borderRadius: 4, padding: '1px 3px', cursor: editaNombre ? 'text' : 'default', outline: 'none' }}/>
            {conCambios && <span data-punto-cambios title="Cambios sin guardar" style={{ color: AMARILLO }}>●</span>}
            <span data-editar-nombre role="button" title="Cambiar el nombre" onClick={() => setEditaNombre(true)} style={{ color: B.secundario, cursor: 'pointer', fontSize: 12, padding: '0 2px' }}>✎</span>
            {/* §380: duplicar y borrar, dentro de la pestaña activa */}
            <span data-duplicar role="button" onClick={() => nueva('copia')} title="Duplicar esta vista" style={{ color: B.secundario, cursor: 'pointer', fontSize: 14, padding: '0 2px' }}>⧉</span>
            <span data-borrar-vista role="button" onClick={() => setPregunta({ tipo: 'borrar' })} title="Borrar esta vista" style={{ cursor: 'pointer', padding: '0 2px', display: 'inline-flex' }}><Papelera tamano={14}/></span>
          </span>
        ) : (
          <button key={v.clave} data-pestana-vista={i} onClick={() => conGuardia(() => setIv(i))} style={{ ...pestana, color: B.secundario }}>
            {nombreLimpio(v.nombre) || 'Vista sin nombre'}{conCambiosDe(v) && <span data-punto-cambios title="Cambios sin guardar" style={{ color: AMARILLO, marginLeft: 5 }}>●</span>}</button>
        ))}
        <span style={{ position: 'relative' }}>
          <button data-nueva-vista onClick={() => setMenuNueva(x => !x)} style={{ ...pestana, background: 'transparent', color: B.enlace }}>+ Nueva vista ▾</button>
          {menuNueva && <div data-menu-nueva style={{ position: 'absolute', top: '100%', left: 0, zIndex: 20, background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: 8, padding: 4, minWidth: 200, boxShadow: `0 6px 20px ${B.sombra}` }}>
            {[['cero', 'Desde cero (sin filtros)'], ['copia', 'Copia de esta vista']].map(([k, tx]) => (
              <button key={k} data-nueva={k} onClick={() => nueva(k)} style={{ ...S.enlace, display: 'block', width: '100%', padding: '6px 10px', color: B.texto, fontSize: 13 }}>{tx}</button>))}
          </div>}
        </span>
        <span style={{ flex: 1 }}/>
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', paddingBottom: 4 }}>
          {avisoVista && <span data-aviso-vista style={{ color: AMARILLO, fontSize: 13 }}>⚠ {avisoVista}</span>}
          {vistasError && <span data-error-vistas style={{ color: ROJO, fontSize: 13 }}>⚠ {vistasError}</span>}
          {actual.id != null && <TesisEnlace lista={tesisDe(enlacesTesis, 'vista', actual.id)} onAbrir={onAbrirTesis}/>}
          {actual.id != null && onAvisarVista && <button data-avisar-vista onClick={() => onAvisarVista(actual.id)} title={`Crea una alerta: cada día, tras el cierre, te avisa de los valores de «${nombreLimpio(actual.nombre)}» que rompen o se ponen a punto con los patrones de «Oportunidades» (con la vista tal como está guardada)`}
            style={{ ...S.boton, padding: '4px 10px', fontSize: 13 }}>🔔 Avisarme de esta vista</button>}
          <button data-guardar-lista disabled={!ev.f2.length} onClick={() => { setHecho(null); setLista({ nombre: nombrePropuesto(nombreLimpio(actual.nombre)), error: null, guardando: false }) }}
            title="Crea una lista de la Watchlist con los valores que pasan (fija: no cambia sola)" style={{ ...S.boton, padding: '4px 10px', fontSize: 13, opacity: ev.f2.length ? 1 : 0.5 }}>☰ Guardar como lista ({ev.f2.length})</button>
          <button data-descartar disabled={!conCambios || guardando} onClick={descarta} style={{ ...S.boton, padding: '4px 10px', fontSize: 13, opacity: conCambios ? 1 : 0.5, cursor: conCambios ? 'pointer' : 'default' }}>Descartar cambios</button>
          <button data-guardar disabled={!conCambios || guardando} onClick={guarda} style={{ ...(conCambios ? S.botonVerde : S.botonDesactivado), padding: '4px 12px', fontSize: 13 }}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </span>
      </div>
      {hecho && <div data-lista-hecha style={{ color: VERDE, fontSize: 13 }}>{hecho}</div>}

      {/* §15: los FILTROS ARRIBA, como Finviz: pestañas, el mercado, los precios, el embudo y «Filtros ▲»; debajo, la rejilla */}
      <div data-bloque-filtros style={{ ...S.tarjeta, borderRadius: 8, flexShrink: 0, overflow: 'visible' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', padding: '6px 10px', fontSize: 13, borderBottom: panelOculto ? 'none' : `1px solid ${B.borde}` }}>
          <span style={{ display: 'inline-flex', border: `1px solid ${B.borde}`, borderRadius: 6, overflow: 'hidden' }}>
            {PESTANAS_FILTROS.map(([k, t], i) => { const on = piso === k && !panelOculto, n = cuentaPestana(k)
              return <button key={k} data-piso={k} onClick={() => { setPiso(k); ponPanelOculto(false) }}
                style={{ fontFamily: B.letra, fontSize: 13, padding: '4px 12px', border: 'none', borderLeft: i ? `1px solid ${B.borde}` : 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                  background: on ? B.sel : 'transparent', color: on ? B.titulo : B.secundario, fontWeight: on ? 700 : 400 }}>
                {t}{n ? <span data-cuantos-pestana={k} style={{ display: 'inline-block', minWidth: 16, padding: '0 4px', marginLeft: 5, borderRadius: 999, background: B.selBorde, color: '#fff', fontSize: 10, textAlign: 'center' }}>{n}</span> : null}</button> })}
          </span>
          <AyudaFiltro a={AYUDA_FILTROS}/>
          <span style={{ flex: 1 }}/>
          <span data-mercado style={{ display: 'inline-flex', alignItems: 'center' }} title={refs[MERCADO] ? `Informativo: no es un filtro. SPY ${fmt(refs[MERCADO].cierre, 2)} frente a EMA 200 ${fmt(refs[MERCADO].ema200, 2)} (cierre del ${fechaCorta(refs[MERCADO].fecha)})` : 'Informativo: no es un filtro.'}>
            <span style={S.secundario}>Mercado (SPY):&nbsp;</span>
            {mercado == null ? <span style={S.apagado}>sin precios</span>
              : mercado >= 0 ? <span style={{ color: VERDE }}>por encima de su EMA 200 ✓ ({mercado > 0 ? '+' : ''}{fmt(mercado)} %)</span>
              : <span style={{ color: ROJO }}>por debajo de su EMA 200 ✗ ({fmt(mercado)} %)</span>}
            <AyudaFiltro a={AYUDAS.mercado}/>
          </span>
          <span data-precios style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={S.apagado}>Precios: {fechaPrecios ? `cierre del ${fechaCorta(fechaPrecios)}` : 'sin cargar'}{sinPrecios && fechaPrecios ? ` · ${sinPrecios} sin precios` : ''}</span>
            {viejos && <span data-datos-viejos style={{ color: AMARILLO }} title="El screener se pone al día solo cuando el PC y la base están encendidos. Si el aviso sigue mañana, díselo a Claude. Sin el PEG esperado, las empresas no pasan ese filtro.">⚠ {viejos}</span>}
            {act && !act.fin
              ? <><span data-progreso style={{ color: B.secundario }}>Actualizando {act.hechos} de {act.total}…</span>
                  <button data-parar onClick={() => { paraRef.current = true }} style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Parar</button></>
              : <button data-actualizar onClick={actualizaPrecios} disabled={estado.cargando || !!estado.error} title="Descarga el último cierre de todos los valores (unos 2–3 minutos). No suele hacer falta: el screener se pone al día solo, los precios cada mañana y las cuentas cada semana, con el PC y la base encendidos." style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>⟳ Actualizar precios</button>}
            {act?.fin && <span data-act-fin style={{ color: act.fallos.length ? AMARILLO : VERDE }} title={act.fallos.length ? 'Sin precios: ' + act.fallos.join(', ') : undefined}>
              {act.parado ? `Parado: ${act.hechos} de ${act.total}` : '✓ Hecho'}{act.fallos.length ? ` · ${act.fallos.length} sin precios` : ''}</span>}
            <AyudaFiltro a={AYUDAS.precios}/>
          </span>
          <span data-embudo style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap', color: B.secundario }}>
            <span data-explica-embudo="0" title={explicaEmbudo(0)} style={{ cursor: 'help' }}>Universo <b data-embudo-n="0" style={embudoN}>{estado.cargando ? '…' : ev.universo.length}</b></span>
            <span data-explica-embudo="1" title={explicaEmbudo(1)} style={{ cursor: 'help' }}>→ 1 · Fundamentales <b data-embudo-n="1" style={embudoN}>{estado.cargando ? '…' : ev.f1.length}</b></span>
            <span data-explica-embudo="2" title={explicaEmbudo(2)} style={{ cursor: 'help' }}>→ 2 · Técnico <b data-embudo-n="2" style={{ ...embudoN, color: VERDE }}>{estado.cargando ? '…' : ev.f2.length}</b></span>
          </span>
          {panelOculto
            ? <button data-mostrar-panel onClick={() => ponPanelOculto(false)} title="Enseñar los filtros" style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Filtros ▼</button>
            : <button data-ocultar-panel onClick={() => ponPanelOculto(true)} title="Ocultar los filtros (queda una línea con los encendidos y la tabla sube)" style={{ ...S.boton, padding: '2px 10px', fontSize: 13 }}>Filtros ▲</button>}
        </div>
        {panelOculto ? (
          <div data-resumen-filtros style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '0 10px 8px', fontSize: 13 }}>
            {vista.sectoresFuera.length > 0 && <span style={chipResumen}>Sin {vista.sectoresFuera.length} sector{vista.sectoresFuera.length === 1 ? '' : 'es'}
              <span data-quitar="sectores" title="Volver a poner todos los sectores" onClick={() => cambia(v => ({ ...v, sectoresFuera: [] }))} style={equis}>✕</span></span>}
            {encendidos.map(f => { const c = vista.filtros[f.id], n = ev.cuantos[f.id]
              return <span key={f.id} data-encendido={f.id} style={chipResumen}>{f.columna || f.nombre} {f.conEstrategia ? `(${estSenal ? estSenal.name : 'sin estrategia'}${velasSen === 'semanal' ? ' · semanales' : ''}) en ${textoEncendido(f, c)}` : textoEncendido(f, c)}{f.extra && c?.[f.extra.clave] !== '' && c?.[f.extra.clave] != null ? ` (si el SPY cae ≥ ${String(c[f.extra.clave]).replace('.', ',')} ${f.extra.unidad})` : ''}
                {n ? <b style={{ color: ROJO, fontWeight: 400 }}> −{n}</b> : null}
                <span data-quitar={f.id} title="Quitar este filtro" onClick={() => cambiaFiltro(f.id, { on: false })} style={equis}>✕</span></span> })}
            {!encendidos.length && !vista.sectoresFuera.length && <span style={S.apagado}>Ningún filtro encendido</span>}
          </div>
        ) : (
          <div data-panel-filtros style={{ padding: '6px 10px 10px', fontSize: 13 }}>
            {(piso === 'U' || piso === 'todos') && universoYSectores}
            {(piso === 'T' || piso === 'todos') && <div data-tecnico-diarias style={{ color: B.secundario, margin: '2px 0' }}><b>{piso === 'T' ? 'Técnico' : 'Los filtros técnicos'}</b> · con velas diarias, al cierre del {fechaCorta(fechaPrecios)}. Un valor sin precios no pasa un filtro encendido.</div>}
            {piso !== 'U' && rejilla(piso === 'todos' ? ['F', 'T'] : [piso])}
            {(piso === 'T' || piso === 'todos') && <div data-fila-estrategia style={{ borderTop: `1px solid ${B.borde}`, marginTop: 4, paddingTop: 8 }}>{FILTROS.filter(f => f.conEstrategia).map(celdaFiltro)}</div>}
            {(piso === 'T' || piso === 'todos') && conSenal?.on && <div style={{ ...S.apagado, marginTop: 4 }}>
              {conSenal.estrategia != null && !estSenal && estSenales.length > 0 && <span data-senal-sin style={{ color: AMARILLO }}>⚠ La estrategia de «Da señal de compra» ya no está: elige otra. </span>}
              {conSenal.estrategia == null && estSenales.length > 0 && <span data-senal-elige>«Da señal de compra»: sin estrategia elegida, el filtro no quita nada. </span>}
              {estSenal && <span data-senal-estado>
                {calcSenal && calcSenal.clave === clave ? `Calculando ${calcSenal.hechos} de ${calcSenal.total}…`
                  : mapaVals.length ? `Calculado para ${mapaVals.length}${ultimaSenal ? ` · última vela del ${fechaCorta(ultimaSenal)}` : ''}${sinCalcularSenal ? ` · ${sinCalcularSenal} sin calcular` : ''}` : ''}</span>}
            </div>}
          </div>
        )}
      </div>

      {estado.error && <div style={{ color: ROJO }}>⚠ {estado.error}</div>}

      {/* Resultados, a todo el ancho */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Resultados */}
        <div style={{ ...S.tarjeta, flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div data-pestanas-resultados style={{ display: 'flex', gap: 2, alignItems: 'flex-end', padding: '6px 10px 0', borderBottom: `1px solid ${B.borde}` }}>
            {PESTANAS_RESULTADOS.map(([k, t, tip]) => { const on = resultados === k
              return <button key={k} data-resultados={k} data-activa={on ? '1' : '0'} title={tip} onClick={() => ponResultados(k)}
                style={{ fontFamily: B.letra, fontSize: 13, padding: '4px 16px', borderRadius: '7px 7px 0 0', borderStyle: 'solid', borderWidth: '1px 1px 0 1px', borderColor: on ? B.selBorde : B.borde, cursor: 'pointer', whiteSpace: 'nowrap', background: on ? B.cabecera : 'transparent', color: on ? B.titulo : B.secundario, fontWeight: on ? 700 : 400 }}>{t}</button> })}
            <span style={{ flex: 1 }}/>
            <span style={{ paddingBottom: 4 }}><AyudaFiltro a={AYUDA_RESULTADOS}/></span>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '8px 12px', borderBottom: `1px solid ${B.borde}`, fontSize: 13, position: 'relative' }}>
            <b data-n-filas style={{ color: B.titulo }}>{filas.length} valores</b>
            <ConLimpiar valor={busca} onLimpia={() => setBusca('')}>
              <input data-busca placeholder="Buscar valor o sector" value={busca} onChange={e => setBusca(e.target.value)} style={{ ...caja, width: 200 }}/>
            </ConLimpiar>
            <label style={{ ...etiqueta, display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer', color: B.secundario }}>
              <input type="checkbox" data-ver-no checked={verNo} onChange={e => setVerNo(e.target.checked)}/>ver también los que no pasan (en gris)</label>
            <span style={{ flex: 1 }}/>
            {resultados === 'custom' ? <>
              {colsCustom.includes('exigido') && <>
                <span style={{ color: B.secundario }}>Crec. exigido con PEG razonable</span>
                <input data-peg type="number" step="0.1" min="0.1" value={vista.pegRazonable} style={{ ...caja, width: 56 }}
                  onChange={e => cambia(v => ({ ...v, pegRazonable: Number(e.target.value) > 0 ? Number(e.target.value) : v.pegRazonable }))}/></>}
              <button data-abrir-columnas onClick={() => setMenuCols(x => !x)} title="Elegir qué columnas se ven" style={{ ...S.boton, padding: '3px 10px', fontSize: 13 }}>⚙ Columnas ({colsCustom.length})</button>
              <AyudaFiltro a={AYUDA_CUSTOM}/>
              {menuCols && menuGrupos(colsCustom, ponColumnas, 'El orden: arrastrando la cabecera', 'Sector, precio y una por filtro encendido, como en «Filtros» (y vuelven a cambiar al encender o apagar un filtro)')}
            </> : resultados === 'charts' ? <>
              {segmento('tam', ch.tam, [['grande', 'Grandes · 4', '4 gráficos por fila, con la leyenda y las fechas de los meses'], ['peq', 'Pequeños · 6', '6 gráficos por fila']], 'Tamaño de los gráficos')}
              {segmento('tipo', ch.tipo, [['velas', 'Velas'], ['linea', 'Línea', 'Solo el cierre']])}
              {segmento('marco', ch.marco, Object.entries(MARCOS).map(([k, m]) => [k, m.boton, `Últimos ${m.texto} (${m.velas} velas)`]))}
              {[['ema200', 'EMA 200', GRAF.ema200], ['ema50', 'EMA 50', GRAF.ema50], ['ema20', 'EMA 20', GRAF.ema20], ['vol', 'volumen', B.secundario]].map(([k, tx, col]) => (
                <label key={k} style={{ ...etiqueta, display: 'inline-flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" data-charts-casilla={k} checked={!!ch[k]} onChange={e => ponCharts({ [k]: e.target.checked })}/><span style={{ color: col }}>{tx}</span></label>))}
              <button data-abrir-columnas onClick={() => setMenuCols(x => !x)} title="Elegir qué cifras salen debajo de cada gráfico" style={{ ...S.boton, padding: '3px 10px', fontSize: 13 }}>⚙ Cifras ({cifrasCharts.length})</button>
              <AyudaFiltro a={AYUDA_CHARTS}/>
              {ch.marco !== 'diario' && <span data-charts-diarias style={{ flexBasis: '100%', color: AMARILLO }}>Ves velas {ch.marco === 'mensual' ? 'mensuales' : 'semanales'}, pero las EMA 200, 50 y 20 son de días: las mismas que usan los filtros.</span>}
              {menuCols && menuGrupos(cifrasCharts, ponCifras, 'Debajo de cada gráfico, en este orden', 'Las de los filtros encendidos (y vuelven a cambiar al encender o apagar un filtro)')}
            </> : resultados === 'oportunidades' ? <>
              <span style={{ color: B.secundario }}>{Object.values(SETUPS).join(' · ')}</span>
              <AyudaFiltro a={AYUDA_OPORTUNIDADES}/>
            </> : <>
            <label style={{ ...etiqueta, display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer', color: B.secundario }}>
              <input type="checkbox" data-ver-exigido checked={!!vista.verExigido} onChange={e => cambia(v => ({ ...v, verExigido: e.target.checked }))}/>ver crecimiento exigido</label>
            {vista.verExigido && <>
              <span style={{ color: B.secundario }}>con PEG razonable</span>
              <input data-peg type="number" step="0.1" min="0.1" value={vista.pegRazonable} style={{ ...caja, width: 56 }}
                onChange={e => cambia(v => ({ ...v, pegRazonable: Number(e.target.value) > 0 ? Number(e.target.value) : v.pegRazonable }))}/>
            </>}
            <AyudaFiltro a={AYUDAS.exigido}/>
            </>}
          </div>
          <div style={{ overflow: 'auto', flex: 1 }}>
            {estado.cargando ? <div style={{ ...S.apagado, padding: 20 }}>Cargando las empresas…</div> : resultados === 'oportunidades' ? (
              <ScreenerOportunidades key={cacheN} empresas={filas.filter(e => ev.pasaTodo.has(e.simbolo))} cache={oporCache.current} pide={pideOportunidades} visible={visible} detalle={detalle} onDetalle={setDetalle}
                velasCache={velasCache.current} leeVelas={leeVelas} mercado={mercado} onIrAValor={onIrAValor} creaAlerta={creaAlerta}
                anadeWatchlist={async (sy, nombre) => { const r = await anadeWatchlist(sy, nombre); if (!r?.ya) onListaGuardada?.(); return r }} fichaInicial={inicial.fichaOpor || null}
                filtrosOpor={vista.oportunidades} onFiltrosOpor={(x) => cambia(v => ({ ...v, oportunidades: normalizaFiltrosOpor(x) }))} inicialFiltroAbierto={inicial.filtroOporAbierto || null}/>
            ) : resultados === 'charts' ? (
              filas.length ? <ScreenerCharts key={cacheN} filas={filas} pasaTodo={ev.pasaTodo} ajustes={ch} cifras={cifrasCharts} vista={vista} cache={velasCache.current} leeVelas={leeVelas} onDetalle={setDetalle}/>
                : <div style={{ color: B.secundario, padding: 20, textAlign: 'center' }}>{busca ? 'Ningún valor coincide con la búsqueda.' : 'Ningún valor pasa todos los filtros. Prueba a quitar alguno (el número rojo «−N» dice cuántos quita cada uno).'}</div>
            ) : resultados === 'custom' ? (
              <table data-tabla="custom" style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
                <thead><tr>
                  <th data-col="simbolo" onClick={() => ordena('simbolo')} title="Pulsa para ordenar"
                    style={{ ...cel, position: 'sticky', top: 0, background: B.cabecera, color: B.titulo, cursor: 'pointer', textAlign: 'left', fontWeight: 600, zIndex: 1 }}>
                    Valor{orden.col === 'simbolo' ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}</th>
                  {colsCustom.map(id => { const c = COLUMNA[id], destino = sobre === id && arrastra && arrastra !== id
                    return <th key={id} data-col={id} draggable onClick={() => ordena(id)} title={(c.filtro ? c.filtro.nombre + '. ' : '') + 'Pulsa para ordenar; arrastra para cambiar el orden'}
                      onDragStart={e => { setArrastra(id); try { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move' } catch (_) {} }}
                      onDragEnd={() => { setArrastra(null); setSobre(null) }}
                      onDragOver={e => { e.preventDefault(); if (sobre !== id) setSobre(id) }}
                      onDrop={e => { e.preventDefault(); if (arrastra) ponColumnas(mueveColumna(colsCustom, arrastra, id)); setArrastra(null); setSobre(null) }}
                      style={{ ...cel, position: 'sticky', top: 0, background: B.cabecera, color: B.titulo, cursor: 'grab', textAlign: c.izquierda ? 'left' : 'right', fontWeight: 600, zIndex: 1,
                        opacity: arrastra === id ? 0.4 : 1, boxShadow: destino ? `inset ${colsCustom.indexOf(arrastra) < colsCustom.indexOf(id) ? '-3px' : '3px'} 0 0 ${B.selBorde}` : undefined }}>
                      {c.titulo}{orden.col === id ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}
                      <span data-quitar-columna={id} role="button" title="Quitar la columna" onClick={e => { e.stopPropagation(); ponColumnas(conColumna(colsCustom, id, false)) }}
                        style={{ color: B.apagado, marginLeft: 6, cursor: 'pointer', fontWeight: 400 }}>✕</span></th> })}
                </tr></thead>
                <tbody>
                  {filas.map(e => { const dentro = ev.pasaTodo.has(e.simbolo)
                    return (
                      <tr key={e.simbolo} data-fila={e.simbolo} onClick={() => setDetalle(e.simbolo)} title="Pulsa para ver el detalle" style={{ opacity: dentro ? 1 : 0.5, cursor: 'pointer', background: detalle === e.simbolo ? B.sel : undefined }}>
                        <td style={{ ...cel, textAlign: 'left' }} title={e.aviso || undefined}><b style={{ color: B.enlace }}>{e.simbolo}</b> <span style={{ color: B.secundario }}>{e.nombre}</span></td>
                        {colsCustom.map(id => { const c = COLUMNA[id], cf = c.filtro && vista.filtros[id]
                          const mal = cf?.on ? !pasa(e, c.filtro, cf) : id === 'exigido' && exigido(e) != null && e.m.crecEsperado != null && exigido(e) > e.m.crecEsperado
                          return <td key={id} data-celda={id} title={c.tip ? c.tip(e, vista) : undefined}
                            style={{ ...cel, textAlign: c.izquierda ? 'left' : 'right', color: mal ? ROJO : id === 'sec' || id === 'esperado' || id === 'indice' ? B.secundario : B.texto }}>{c.texto(e, vista)}</td> })}
                      </tr>) })}
                  {!filas.length && <tr><td colSpan={colsCustom.length + 1} style={{ ...cel, textAlign: 'center', color: B.secundario, padding: 20 }}>
                    {busca ? 'Ningún valor coincide con la búsqueda.' : 'Ningún valor pasa todos los filtros. Prueba a quitar alguno (el número rojo «−N» dice cuántos quita cada uno).'}</td></tr>}
                </tbody>
              </table>) : (
              <table data-tabla style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
                <thead><tr>
                  {[['simbolo', 'Valor'], ['sec', 'Sector'], ['precio', 'Precio $'], ...encendidos.map(f => [f.id, f.columna || f.nombre]), ...(vista.verExigido ? [['exigido', 'Crec. exigido'], ['esperado', 'Crec. esperado']] : [])].map(([k, t], i) => (
                    <th key={k} data-col={k} onClick={() => ordena(k)} title="Pulsa para ordenar"
                      style={{ ...cel, position: 'sticky', top: 0, background: B.cabecera, color: B.titulo, cursor: 'pointer', textAlign: i < 2 ? 'left' : 'right', fontWeight: 600, zIndex: 1 }}>
                      {t}{orden.col === k ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}</th>))}
                </tr></thead>
                <tbody>
                  {filas.map(e => { const dentro = ev.pasaTodo.has(e.simbolo), x = exigido(e)
                    return (
                      <tr key={e.simbolo} data-fila={e.simbolo} onClick={() => setDetalle(e.simbolo)} title="Pulsa para ver el detalle" style={{ opacity: dentro ? 1 : 0.5, cursor: 'pointer', background: detalle === e.simbolo ? B.sel : undefined }}>
                        <td style={{ ...cel, textAlign: 'left' }} title={e.aviso || undefined}><b style={{ color: B.enlace }}>{e.simbolo}</b> <span style={{ color: B.secundario }}>{e.nombre}</span></td>
                        <td style={{ ...cel, textAlign: 'left', color: B.secundario }} title={e.sectorFuente === 'SIC' ? 'Sector aproximado con el código de actividad que declara a la SEC (SIC)' : 'Sector oficial del S&P 500 (GICS)'}>{e.sector || '—'}{e.sectorFuente === 'SIC' ? '*' : ''}</td>
                        <td style={cel}>{fmt(e.precio, 2)}</td>
                        {encendidos.map(f => { const bien = pasa(e, f, vista.filtros[f.id])
                          return <td key={f.id} data-celda={f.id} title={f.titulo ? f.titulo(e) : undefined} style={{ ...cel, color: bien ? B.texto : ROJO }}>{textoCelda(e, f)}</td> })}
                        {vista.verExigido && <>
                          <td data-celda="exigido" title={x == null ? undefined : `PER ${fmt(e.m.per)} ÷ PEG ${fmt(vista.pegRazonable)}`} style={{ ...cel, color: x != null && e.m.crecEsperado != null && x > e.m.crecEsperado ? ROJO : B.texto }}>{x == null ? '—' : fmt(x) + ' %'}</td>
                          <td data-celda="esperado" title={e.m.crecEsperado == null ? 'Yahoo no da el PEG esperado (o no hay PER)' : `PER ${fmt(e.m.per)} ÷ PEG esperado ${fmt(e.m.pegEsp, 2)} (Yahoo)`} style={{ ...cel, color: B.secundario }}>{e.m.crecEsperado == null ? '—' : fmt(e.m.crecEsperado) + ' %'}</td>
                        </>}
                      </tr>) })}
                  {!filas.length && <tr><td colSpan={encendidos.length + 3 + (vista.verExigido ? 2 : 0)} style={{ ...cel, textAlign: 'center', color: B.secundario, padding: 20 }}>
                    {busca ? 'Ningún valor coincide con la búsqueda.' : 'Ningún valor pasa todos los filtros. Prueba a quitar alguno (el número rojo «−N» dice cuántos quita cada uno).'}</td></tr>}
                </tbody>
              </table>)}
          </div>
          <div style={{ ...S.apagado, padding: '4px 12px', borderTop: `1px solid ${B.borde}` }}>
            {resultados === 'charts' && <span data-nota-charts>Precios guardados: {fechaPrecios ? `cierre del ${fechaCorta(fechaPrecios)}` : 'sin cargar'} · los gráficos se cargan según bajas · pulsa uno para ver su detalle · </span>}
            {resultados === 'oportunidades' && <span data-nota-opor>Solo los valores que pasan todos los filtros (y el buscador) · velas guardadas y lo último de Yahoo · pulsa una fila para ver su detalle · </span>}
            {resultados === 'custom' && <span data-nota-custom>{vista.columnas == null ? 'Ahora salen las de los filtros' : 'Columnas guardadas con la vista'} · arrastra una cabecera para cambiar el orden · ✕ quita la columna · </span>}
            Cuentas de la SEC (EDGAR) del {fechaCorta(fecha)} · el PEG esperado es de Yahoo, solo de hoy · importes en millones de la moneda de sus cuentas · * sector aproximado (código SIC) · en <span style={{ color: ROJO }}>rojo</span>, la cifra que no pasa ese filtro (o el crecimiento exigido mayor que el esperado) · pasa el ratón por una cifra para ver de dónde sale
          </div>
        </div>
      </div>
      {lista && (
        <Pregunta id="lista" texto={`Guardar los ${ev.f2.length} valores que pasan como una lista de la Watchlist`} aviso={lista.error}
          detalle="La lista es FIJA: guarda los valores de hoy y no cambia sola. Los que no estén en tu Watchlist se añaden en el grupo «Screener»."
          extra={<input data-nombre-lista autoFocus value={lista.nombre} maxLength={120} onChange={e => setLista(l => ({ ...l, nombre: e.target.value, error: null }))}
            onKeyDown={e => { if (e.key === 'Enter' && !lista.guardando) guardaLista() }} style={{ ...caja, width: '100%', boxSizing: 'border-box', marginBottom: 16, fontSize: 14, padding: '6px 8px' }}/>}>
          <button data-p="cancelar" style={SA.boton} onClick={() => setLista(null)}>Cancelar</button>
          <button data-p="guardar-lista" disabled={lista.guardando || !lista.nombre.trim()} style={lista.guardando || !lista.nombre.trim() ? SA.botonDesactivado : SA.botonVerde} onClick={guardaLista}>{lista.guardando ? 'Guardando…' : 'Guardar lista'}</button>
        </Pregunta>)}
      {detalle && (() => { const e = empresas.find(x => x.simbolo === detalle); return e ? <Cajon e={e} vista={vista} dentro={ev.pasaTodo.has(e.simbolo)} nombreVista={nombreLimpio(actual.nombre)} onCierra={() => setDetalle(null)} onIrAValor={onIrAValor}/> : null })()}
      {pregunta?.tipo === 'salir' && (
        <Pregunta id="salir" texto={`Tienes cambios sin guardar en la vista «${nombreLimpio(actual.nombre) || 'Vista sin nombre'}».`}>
          <button data-p="cancelar" style={SA.boton} onClick={() => setPregunta(null)}>Cancelar</button>
          <button data-p="salir" style={SA.boton} onClick={() => { const a = pregunta.accion; setPregunta(null); descarta(); a() }}>Salir sin guardar</button>
          <button data-p="guardar" style={SA.botonVerde} onClick={async () => { const a = pregunta.accion; setPregunta(null); if (await guarda()) a() }}>Guardar</button>
        </Pregunta>)}
      {pregunta?.tipo === 'borrar' && (
        <Pregunta id="borrar" texto={`¿Borrar la vista «${nombreLimpio(actual.nombre) || 'Vista sin nombre'}»?`} aviso="No se puede deshacer.">
          <button data-p="cancelar" style={SA.boton} onClick={() => setPregunta(null)}>Cancelar</button>
          <button data-p="borrar" style={{ ...SA.boton, color: '#f85149', borderColor: '#f85149' }} onClick={borra}>Borrar</button>
        </Pregunta>)}
    </div>
  )
}
// El CAJÓN de un valor (a la derecha, por encima): ✓/✗ de cada filtro de la vista con su cuenta y su fuente, el crecimiento que
// exige el precio frente al esperado, y enlaces a su ficha de Fundamentals y a su gráfico.
export function Cajon({ e, vista, dentro, nombreVista, onCierra, onIrAValor }) {
  const ex = e.m.per == null ? null : e.m.per / vista.pegRazonable
  const fila = (f) => {
    const c = vista.filtros[f.id], on = !!c?.on, bien = pasa(e, f, c)
    return (
      <tr key={f.id} data-cajon-filtro={f.id}>
        <td style={{ padding: '5px 0', verticalAlign: 'top' }}>
          {on ? (bien ? <span style={{ color: VERDE }}>✓</span> : <span style={{ color: ROJO }}>✗</span>) : <span style={{ color: B.apagado }}>·</span>} {f.nombre}<Fuente f={f.fuente}/>
          {f.formula && <div style={{ color: B.apagado, fontSize: 12, marginLeft: 14 }}>{f.formula(e)}</div>}
        </td>
        <td style={{ padding: '5px 0 5px 10px', textAlign: 'right', verticalAlign: 'top', whiteSpace: 'nowrap', color: on && !bien ? ROJO : B.texto }}>{textoCelda(e, f)}</td>
      </tr>)
  }
  const enlace = { ...S.boton, padding: '5px 10px', fontSize: 13 }
  return (
    <div data-cajon={e.simbolo} style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 440, maxWidth: '100%', zIndex: 2500, background: B.tarjeta, borderLeft: `1px solid ${B.borde}`,
      boxShadow: `-8px 0 24px ${B.sombra}`, padding: 16, overflowY: 'auto', boxSizing: 'border-box', fontFamily: B.letra, fontSize: 13, color: B.texto }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: B.titulo, flex: 1 }}>{e.simbolo} · {e.nombre}</div>
        <button data-cierra-cajon onClick={onCierra} title="Cerrar (Esc)" style={{ ...S.boton, padding: '2px 9px' }}>✕</button>
      </div>
      <div style={{ color: B.secundario, margin: '4px 0 10px' }}>
        {e.sector || 'sin sector'}{e.sectorFuente === 'SIC' ? ' (aprox.)' : ''} · {fmt(e.precio, 2)} $ · {dentro ? <span style={{ color: VERDE }}>pasa la vista «{nombreVista}»</span> : <span style={{ color: ROJO }}>no pasa la vista «{nombreVista}»</span>}
      </div>
      {onIrAValor && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button data-ir="fundamentals" style={enlace} onClick={() => onIrAValor(e.simbolo, 'fundamentals')}>🏦 Ficha de Fundamentals ↗</button>
        <button data-ir="watchlist" style={enlace} onClick={() => onIrAValor(e.simbolo, 'watchlist')}>📈 Gráfico ↗</button>
      </div>}
      {e.aviso && <div style={{ color: AMARILLO, marginBottom: 10 }}>⚠ {e.aviso}</div>}
      <div data-exigido style={{ background: B.sel, border: `1px solid ${B.selBorde}`, borderRadius: 8, padding: '8px 10px', marginBottom: 12 }}>
        <b>Crecimiento que exige el precio:</b>{' '}
        {ex == null ? (e.moneda && e.moneda !== 'USD' ? `cuentas en ${e.moneda}: no se calcula.` : 'sin beneficio, no se calcula.')
          : <>PER {fmt(e.m.per)} ÷ PEG {fmt(vista.pegRazonable)} = <b>{fmt(ex)} % al año</b>.{' '}
            {e.m.crecEsperado != null ? <>Los analistas esperan {fmt(e.m.crecEsperado)} % (PER ÷ PEG esperado de Yahoo) → {ex > e.m.crecEsperado ? <b style={{ color: ROJO }}>el precio pide más de lo esperado</b> : <b style={{ color: VERDE }}>el precio pide menos de lo esperado</b>}.</> : 'Yahoo no da el crecimiento esperado.'}</>}
      </div>
      <div style={{ ...grupoEst, marginTop: 0 }}>1 · Fundamentales</div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>{FILTROS.filter(f => f.piso === 'F').map(fila)}</tbody></table>
      <div style={grupoEst}>2 · Técnico</div>
      <table data-cajon-tecnico style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>{FILTROS.filter(f => f.piso === 'T' && !f.proximamente).map(fila)}</tbody></table>
      <p style={{ color: B.apagado, fontSize: 12 }}>✓/✗ solo en los filtros encendidos de la vista; «·» = apagado (se ve el dato igualmente). Cuentas hasta el {fechaCorta(e.cuentasHasta)}{e.moneda && e.moneda !== 'USD' ? `, en ${e.moneda}` : ''}; precio del {fechaCorta(e.precioFecha)}{e.tecnico ? `; técnico con el cierre del ${fechaCorta(e.tecnico.fecha)}` : '; sin precios para el técnico'}{e.pegFecha ? `; PEG esperado del ${fechaCorta(e.pegFecha)}` : ''}.</p>
    </div>)
}
const grupoEst = { display: 'flex', alignItems: 'center', margin: '12px 0 4px', fontSize: 12, fontWeight: 700, color: B.secundario, textTransform: 'uppercase', letterSpacing: '0.04em' }

// components/BuilderPlan.js — el paso 3 del Builder, «Convertirla en plan» (opción A del boceto, versión 2; docs/builder.md, §48). Se
// entra desde el paso 3 de la barra de pasos y desde «Paso 3 · Convertirla en plan» del resultado del paso 2 (siempre activo, también si
// la prueba no pasa). Una estrategia de tarjetas en UNA acción con el dinero de la persona: a la izquierda los bloques y «Tu dinero»; a
// la derecha, el resultado, que se recalcula solo ~600 ms después del último cambio (/api/plan, el motor de lib/planes/ sin tocar; si
// hay un cálculo en marcha, manda el último). Los números y los textos, en lib/builder/planPantalla.js. NORMA de esta pantalla: las
// explicaciones no ocupan sitio fijo; cada término lleva su «?» (components/BuilderAyuda.js) con un ejemplo con números, y los avisos
// van en una línea.
// Parte 2 (§48): arriba, una pestaña por plan guardado (planes_inversion, lib/builder/planesGuardados.js) y los nuevos sin guardar,
// con «+ Añadir plan» (copia los ajustes de ahora) y «Comparar planes» (§128: components/ComparaPlanes.js). «Guardar este plan» pide el nombre; uno guardado,
// «Guardar cambios» (§50: solo si hay cambios), «Duplicar» y «Borrar» (con confirmación). Un plan guardado lleva la foto de su estrategia: si la
// estrategia ha cambiado desde entonces, una línea lo avisa y deja usar la versión guardada (por defecto) o la de ahora.
// §49: el desplegable con todas las estrategias de tarjetas y su prueba («pasa el azar / no pasa / sin prueba»); al entrar se abre el
// plan guardado más reciente de la estrategia (o, sin ninguno, un plan nuevo): otro plan nuevo solo con «+ Añadir plan», y los nuevos
// se cierran con su ×; una fila arriba (pestañas, guardar, comparar) y los avisos en otra; la columna de ajustes, fija al bajar en
// escritorio; la comisión en %, en € fijos o en % con mínimo; con el ocioso en liquidez no se compara el ocioso.
// §50: la base de datos con el token vigente (y renovado ante 401/403); los números con coma o punto; la columna de ajustes, fija de
// verdad (esta página es la que se desplaza en escritorio); «Guardar cambios» solo con cambios y «Duplicar»; el gráfico con líneas
// continuas y finas y el importe final de cada una; «Buy&Hold X»; la línea gris de las estrategias de código en el desplegable.
// §51: «CAGR del plan»; la tabla sin la fila de liquidez, con impuestos, comisiones y órdenes por separado; los puntos se ven como comas al teclear.
//   estrategias: las filas de `strategies`; estrategiaId: la abierta. cargaSimbolos: los símbolos de la caché de precios (BuilderPanel).
//   onVolver: a «Mi trabajo»; onPaso1(fila): la estrategia en el paso 1; onPaso2: ya no se usa (§273: el plan no lleva a validar).
//   deps (opcional, para las pruebas): { ctx, calcula(plan) } en lugar de la sesión y de /api/plan. inicial (opcional, para las pruebas
//   de montaje): { ajustes, resultado ({ respuesta, plan }), error, calculando, pruebas, resultadoPrueba, simbolos, planes
//   (las filas guardadas), pestana (la abierta: «g<id>» o «n1»), cambio ({ cambiada, borrada }), pideNombre, borrando,
//   nuevas ([{ clave, nombre, base }]), cerrando (la clave de la pestaña que pide confirmación) }.
//   pruebas: las de todas las estrategias (con estrategia_id).
// §54: la cabecera B (CabeceraPasos) y las PESTAÑAS DE PLANES (components/BuilderPestanas.js, lib/builder/pestanasPlan.js): una por plan abierto, con su orden guardado en la base
// (builder_pestanas); con cambios sin guardar, cualquier salida pregunta (la misma ventana que en Tesis). Esto deja atrás lo de «una pestaña por plan guardado» de la parte 2 y la «×» de §49.
//   planId: el plan que se pide abrir (desde una tesis). salida: un ref; la página pregunta por él antes de salir del Builder. inicial, además: orden, pregunta ({ tipo }), ventana ('nuevo' | { duplica }), borrando (la clave), avisoPlan, anchoPestanas.
import { useState, useEffect, useMemo, useRef, useContext, useCallback } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import { CabeceraPasos } from './BuilderPanel'
import BuilderPestanas from './BuilderPestanas'
import { Pregunta } from './VentanaPregunta'
import Ayuda from './BuilderAyuda'
import BuscadorValor from './BuscadorValor'
import BotonCopiar from './BotonCopiar'
import { marcasLog, separaEtiquetas } from '../lib/builder/escalaGrafico'
import { esDeTarjetas, leerResultado } from '../lib/pruebaAzar'
import { validaPlan, paraHuellaPlan, motivoListaNoCalculable, planListaCalculable } from '../lib/planes/plan'
import { jsonCanonico } from '../lib/lotesLab'
import { valoresDe as valoresDeDef } from '../lib/editor/definicion'   // §294
import { AVISO_BORRADA, ETIQUETA_BORRADA, AVISO_CAMBIADA, AYUDA_CAMBIADA, borrarPlan, cambiarPlan, comparaEstrategia, crearPlan, fotoDelPlan, guardarPestanasConReintento, leerPestanas, listarPlanes, listarPruebasUsuario, nombreLimpio } from '../lib/builder/planesGuardados'
import { cambiaClave, claveDe, conPestana, eligeEntrada, idDe, idsDe, ordenInicial, sinPestana, trasDe, vecina } from '../lib/builder/pestanasPlan'
import { respondeSalida } from '../lib/tesis'
import { esDeCodigo } from '../lib/builder/codigo'
import { ctxConSesion, hayConfigSupabase } from '../lib/supabase'
// §80 (fase 3 de «el plan con lista»): las piezas del panel izquierdo del Backtesting, tal cual, para el bloque «Una lista».
import PanelAsignacion from './backtesting/PanelAsignacion'
import PanelPesos from './backtesting/PanelPesos'
import PanelUniverso from './backtesting/PanelUniverso'
import SelectorValores from './backtesting/SelectorValores'
// §168: del Backtesting solo queda la petición de los candidatos (la de «Tu dinero» con varios valores); la pestaña «La cartera por dentro» ya no está.
import { motivoSinPeticion, peticionesCartera } from './backtesting/PlanPorDentro'
// §335: la CARTERA ÚNICA en la pantalla del plan (boceto bocetos/plan-parte-unica.html, aceptado por Sergi el 06/12): el editor
// (components/CarteraPlan.js) sustituye a las partes; se guarda en formato 2 (lib/planes/cartera.js).
import CarteraPlan from './CarteraPlan'
import { ajustesDeCartera, planDeCartera, carteraVacia, piezaEstrategiaNueva, anadePieza, lineasCartera, dondePieza } from '../lib/builder/carteraPantalla'
import { comoMotor } from '../lib/builder/planPantalla'
import { planParaMotor } from '../lib/planes/cartera'
// §156: la pestaña «Detalle» (un solo cálculo, parte 2): el mismo cálculo de «Tu dinero», por dentro.
import PlanDetalle, { Ampliable, AmpliadoCtx, COLORES_BLOQUE, colorBloque, COLOR_OCIOSO_REGLA } from './PlanDetalle'
import { AYUDA_DETALLE, detallePlan, nombreOcioso } from '../lib/builder/detallePlan'
// §128: «Comparar planes» (opción A: cada plan tal como está guardado).
import ComparaPlanes from './ComparaPlanes'
import { CLAVE_COMPARAR, REFS_COMPARAR, TEXTO_SIN_PLANES, alterna, copiaDeAhora, idCopia, eleccionCopias, elegidosIniciales, mismoId, nombreParaGuardar, paraRecordar, pieza as piezaDe, trasGuardarCopia } from '../lib/builder/comparaPlanes'
import MenuCompararEstrategias from './MenuCompararEstrategias'
import { SelectorEstrategia } from './ListaEstrategias'
import { cargaUniversoMc, nDeUniverso, nombreUniverso, reglaDeUniverso } from '../lib/universoMc'
import { listarVistas as listarVistasScreener } from '../lib/screener/vistasBase'
import { MAX_VALORES_PLAN_VISTA, esUniversoVista, idDeVista, universoDeVista } from '../lib/planes/vistaUniverso'
import { AYUDA_BH_VISTA, AYUDA_REVES, AYUDA_VISTA, DESDE_FOTOS, avisoVista, cuentaVista, filtrosParaReves, lineaFiltros, nombreReves, textoCuenta } from '../lib/builder/vistaPlan'
import FiltrosDelPlan from './FiltrosDelPlan'
import { filtrosPropios, respetaPropios, usoDeLaEstrategia } from '../lib/builder/filtrosPlan'
import { hayFiltrosActivos } from '../lib/filtros'
import { sinTildes } from '../lib/builder/buscar'
// §144: lo que enseña el selector de valores con un plan de «una acción»: la lista manual con su único valor.
const listaDeAccion = (x) => ({ ...(x.lista || {}), universo: 'manual', simbolos: x.activo ? [x.activo] : [] })
import { numeroEs } from '../lib/utils'
import { AJUSTES_PLAN, AVISO_NO_EXISTE, avisoPrueba as textoAvisoPrueba, AYUDA_COMISION, AYUDA_PLAN, ETIQUETA_PRUEBA, OCIOSOS_FIJOS, PERIODOS_PLAN, SIN_OCIOSO, SUBIDA_DEFECTO, TIPOS_COMISION, ajustesDe,
  ayudaCaida, avisoListaSimple, reglaDe, baseNueva, cifrasPlan, conCambios, conComa, nombreNueva, creaCalculador, estadoPrueba, estadosPrueba, esSemanal, velasDeEstrategia, velasDelPlan, euros, fechaCorta, fechasDe, finalesDe, fraseCaidas, pct, planDe, puntos, textoCampo, textoEuros, CLAVE_LINEAS, CLAVE_FRANJA, LINEAS_DEFECTO,
  textoCodigo, textoParaClaudePlan, TITULO_ALTERNATIVAS, resumenDinero, bloquesDe, estrategiaBloque, anadeBloque, quitaBloque, repartirResto, sumaPesos, AYUDA_BLOQUES,
  esBloquePesos, sumaPesosBloque, resumenPesos, AYUDA_PESOS, LLEGA_OPCIONES, filaDeMedidas, sinBloque1, cuantosBloques, quitaBloque1, partesDe, cambiaTipoParte, AYUDA_PARTE, lineasPlan, hayParteEstrategia, AYUDA_ASI_SE_LEE, anadeParteEstrategia, TIPOS_EVENTO } from '../lib/builder/planPantalla'
import { MAX_SIMBOLOS_PESOS } from '../lib/planes/pesos'
import NormasPesos from './NormasPesos'   // §318: las reglas únicas de una parte Buy&Hold
import { lineasNormas, planConNormas, AYUDA_NORMAS } from '../lib/builder/normasPesos'
import OciosoRegla from './OciosoRegla'
import { reglaOciosoNueva, AYUDA_OCIOSO_REGLA, AYUDA_OCIOSO_SIEMPRE } from '../lib/builder/ociosoReglaPantalla'
// §187: los colores de los bloques (el 1, azul, como siempre): COLORES_BLOQUE de PlanDetalle (§188: los mismos en «Detalle»).

const CLAVE_PANEL = 'builder_plan_panel_oculto'   // §165
const CARTERA_VACIA = Object.freeze({ piezas: [], aportaciones: 'ahora', normas: [] })   // §335
// §189: cada bloque, con un marco de su color (más grueso a la izquierda) y la cabecera teñida de su color, para distinguirlos de un vistazo.
const marcoBloque = (color) => ({ borderTop: `1px solid color-mix(in srgb, ${color} 55%, ${B.borde})`, borderRight: `1px solid color-mix(in srgb, ${color} 55%, ${B.borde})`, borderBottom: `1px solid color-mix(in srgb, ${color} 55%, ${B.borde})`, borderLeft: `5px solid ${color}`, borderRadius: B.radioBoton, background: `color-mix(in srgb, ${color} 4%, ${B.tarjeta})` })
const fondoCabeceraBloque = (color) => `color-mix(in srgb, ${color} 16%, transparent)`
// §189: el ancho del panel de la izquierda, arrastrando su borde (se recuerda en este navegador; doble clic = el de siempre).
const CLAVE_ANCHO = 'builder_plan_ancho_panel', ANCHO_MIN = 300, ANCHO_MAX = 760
const CLAVE_ASI = 'builder_plan_asi_se_lee_2'   // §284: «Así se lee tu plan», plegado ('0') o abierto; §342: clave nueva, plegado de entrada ('1' = abierto)
// §178: los colores con significado, como variables (cambian con el tono ☀/☾).
const AMARILLO = C.amarillo, ROJO = C.rojo, VERDE = C.verde, AZUL = C.azul, GRIS_FRANJA = C.ejeCero
const campo = { fontFamily: B.letra, fontSize: B.base, background: B.fondo, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '7px 10px' }
const etiqueta = { fontWeight: 600, color: B.titulo, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 2 }
const celda = { padding: '8px 10px', borderBottom: `1px solid ${B.borde}`, textAlign: 'left', verticalAlign: 'top' }
const cab = { ...celda, color: B.secundario, fontWeight: 600, fontSize: 12, background: B.cabecera }
const seg = (on, desactivado) => ({ fontFamily: B.letra, fontSize: 14, padding: '6px 12px', cursor: desactivado ? 'not-allowed' : 'pointer', border: `1px solid ${on ? B.siguienteBorde : B.borde}`,
  background: on ? B.siguienteFondo : 'transparent', color: desactivado ? B.apagado : on ? B.titulo : B.secundario, fontWeight: on ? 700 : 400 })
const borde = (i, n) => ({ borderRadius: n === 1 ? 6 : i === 0 ? '6px 0 0 6px' : i === n - 1 ? '0 6px 6px 0' : 0, ...(i ? { borderLeft: 'none' } : {}) })

// Un grupo de botones (uno elegido). opciones: [[valor, texto, desactivado?]].
// §202: con un aviso rojo arriba (el plan no es válido), el plan no se calcula: la columna derecha lo dice (antes, «Calculando tu plan…» sin fin).
export const ESPERA_ERRORES = 'Tu plan se calculará cuando arregles lo que sale en rojo arriba.'
// §201: el motor nombra cada bloque por su id interno («Pieza b2: …»); en pantalla, «Parte 2: …» (§283; el número de la columna izquierda).
export function enBloques(texto, plan) {
  return String(texto).replace(/^Pieza ([^:]+):/, (m, id) => {
    const k = (plan?.piezas || []).findIndex(x => x?.id === id)
    return k >= 0 ? `Parte ${k + 1}:` : m
  })
}

function Segmentos({ opciones, valor, onCambia, etiquetaGrupo }) {
  return (
    <div role="group" aria-label={etiquetaGrupo} style={{ display: 'flex', flexWrap: 'wrap' }}>
      {opciones.map(([v, t, des, tip], i) => <button key={String(v)} type="button" aria-pressed={valor === v} disabled={!!des} title={des || tip || undefined} onClick={() => onCambia(v)} style={{ ...seg(valor === v, !!des), ...borde(i, opciones.length) }}>{t}</button>)}
    </div>
  )
}
const Etiqueta = ({ texto, ayuda }) => <div style={etiqueta}>{texto}{ayuda && <Ayuda texto={ayuda} etiqueta={texto}/>}</div>
// §50: un campo de número que acepta coma y punto («0,1» y «0.1»), como components/CondicionesSimulacion.js: un campo de texto con
// inputMode="decimal" y el texto que se escribe como estado suyo («0,» todavía no es un número y no se borra). Cada texto que ya es un
// número se pasa al momento (a los ajustes va siempre un número; vacío, ''); al salir del campo se reescribe con coma (textoCampo).
// minimo: el menor que se admite (por defecto 0); lo demás no se pasa y, al salir, vuelve el valor de antes.
// §51: todo punto se ve como coma ya al teclear; se cambia en el propio campo y se deja el cursor donde estaba (React no lo reescribe si ya coincide).
// §56: enEuros: fuera del campo se ve con punto de miles (10.000); al entrar en él, sin puntos, y se teclea como siempre (un punto tecleado sigue siendo coma). El valor que va a los ajustes es el mismo número.
function CampoNumero({ valor, onCambia, etiqueta: nombre, ancho, minimo = 0, enEuros = false }) {
  const [txt, setTxt] = useState(() => enEuros ? textoEuros(valor) : textoCampo(valor))
  const dentro = useRef(false)
  useEffect(() => { setTxt(t => enEuros && !dentro.current ? textoEuros(valor) : numeroEs(t) === (valor === '' ? null : Number(valor)) ? t : textoCampo(valor)) }, [valor])
  return <input type="text" inputMode="decimal" aria-label={nombre} value={txt} style={{ ...campo, width: ancho }} onFocus={() => { dentro.current = true; if (enEuros) setTxt(textoCampo(valor)) }} onBlur={() => { dentro.current = false; setTxt(enEuros ? textoEuros(valor) : textoCampo(valor)) }}
    onChange={e => { const el = e.target, t = conComa(el.value), n = numeroEs(t); if (t !== el.value) { const cur = el.selectionStart; el.value = t; el.setSelectionRange(cur, cur) } setTxt(t); if (!t.trim()) onCambia(''); else if (n != null && n >= minimo) onCambia(n) }}/>
}

// El ancho real del gráfico: 1 unidad = 1 píxel, las letras miden siempre 12 px. Sin navegador, 760.
export function useAncho(defecto = 760) {
  const ref = useRef(null)
  const [w, setW] = useState(defecto)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const mide = () => { const x = el.clientWidth; if (x > 0) setW(Math.round(x)) }
    mide()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(mide) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  return [ref, w]
}

// «Cómo crece tu dinero»: tu plan, comprar y mantener la acción (Buy&Hold), el mismo plan con el ocioso en liquidez y lo aportado
// (escalonado), en escala logarítmica; debajo, la franja dentro de la acción / en el ocioso. §50: todas continuas y finas, de colores
// bien distintos, y al final de cada una su nombre y su importe final (el de la tabla: tras vender todo y pagar impuestos y comisiones). §53: el último
// punto de cada línea es ese mismo importe (cifrasPlan), así que línea y etiqueta coinciden.
export const LINEAS_PLAN = [
  { k: 'plan', t: 'Tu plan', color: AZUL, ancho: 2 },
  { k: 'activo', t: 'Buy&Hold', color: C.grisClaro, ancho: 1.5 },
  { k: 'primerDia', t: 'Buy&Hold lista del primer día', color: C.verdeAzulado, ancho: 1.5 },   // §277
  { k: 'spy', t: 'Buy&Hold SPY', color: C.morado, ancho: 1.5 },
  { k: 'qqq', t: 'Buy&Hold QQQ', color: C.cian, ancho: 1.5 },
  { k: 'ociosoLiquidez', t: 'Ocioso en liquidez', color: C.naranja, ancho: 1.5 },
  { k: 'aportado', t: 'Lo aportado', color: C.grisLinea, ancho: 1, escalon: true },
]
const nombreLinea = (l, activo) => l.k === 'activo' && activo ? `${l.t} ${activo}` : l.t
// finales: { plan, activo, spy, qqq, ociosoLiquidez, aportado } en euros (el texto al final de cada línea; sin él, solo el nombre). §57: visibles: { clave: sí o no } (Tu plan siempre se ve); más alto (375 px, antes 250).
// §93: proporcion (con una lista): la franja enseña cada día la parte del dinero en valores (altura azul) y en el ocioso (gris), y al pasar
// el ratón, la fecha y las dos partes.
// §315: qué enseña la franja de debajo, «Caídas» (por defecto) o «Dinero ocioso»: se recuerda en este navegador y cambia a la vez en
// todos los gráficos del plan (el de «Tu dinero», el de «Detalle» y su leyenda).
const oyentesFranja = new Set()
const leeFranja = () => { try { const x = localStorage.getItem(CLAVE_FRANJA); return x === 'ocioso' || x === 'donde' ? x : 'caidas' } catch (_) { return 'caidas' } }
function useVistaFranja() {
  const [v, setV] = useState('caidas')
  useEffect(() => { setV(leeFranja()); oyentesFranja.add(setV); return () => { oyentesFranja.delete(setV) } }, [])
  const pon = (x) => { try { localStorage.setItem(CLAVE_FRANJA, x) } catch (_) {} oyentesFranja.forEach(f => f(x)) }
  return [v, pon]
}
// conOcioso: el plan tiene alguna parte con estrategia (si no, no hay dinero ocioso y la franja solo enseña las caídas).
// §344: tres botones: «Caídas» (si hay curva), «Dónde está tu dinero» (con el detalle del plan: valores / ocioso / liquidez) y «Dinero ocioso»
// (si hay alguna parte con estrategia; con la regla del ocioso, «en el ocioso / esperando»). franjas = { donde, ocioso } (lo que haya).
// §346: «Dinero ocioso» solo si hay algo que enseñar: el ocioso con regla (dentro / esperando) o un ocioso que no es liquidez con su franja de
// días. Con el ocioso en liquidez, «Dónde está tu dinero» ya lo dice (valores / liquidez); antes el botón salía y no enseñaba nada.
const opcionesFranja = (curva, conOcioso, franjas) => [...(curva.caidas?.plan?.length ? ['caidas'] : []), ...(franjas?.donde ? ['donde'] : []),
  ...((franjas ? !!franjas.regla || (franjas.donde?.ocioso && franjas.donde.ocioso !== 'LIQUIDEZ' && conOcioso && curva.dentro?.length > 0) : conOcioso) ? ['ocioso'] : [])]
const vistaFranja = (curva, conOcioso, vista, franjas) => { const o = opcionesFranja(curva, conOcioso, franjas); return o.includes(vista) ? vista : o[0] || 'ocioso' }
function GraficoPlan({ curva, activo, finales = {}, visibles = LINEAS_DEFECTO, proporcion = false, conOcioso = true, franjas = null }) {
  const [ref, W] = useAncho()
  const [hov, setHov] = useState(null)
  const [vistaF, setVistaF] = useVistaFranja()
  const amp = useContext(AmpliadoCtx)   // §166: a pantalla completa, más alto
  const opsF = opcionesFranja(curva, conOcioso, franjas), vista = vistaFranja(curva, conOcioso, vistaF, franjas)
  const verCaidas = vista === 'caidas', conBotones = opsF.length > 1, filaBotones = conBotones || !!curva.caidas?.plan?.length
  // §346: «Dónde está tu dinero» y «Dinero ocioso» (con su regla) se dibujan DENTRO, con la misma línea del tiempo y el mismo alto que «Caídas».
  const dd = vista === 'donde' ? franjas?.donde : null, orr = vista === 'ocioso' ? franjas?.regla : null
  const IZQ = 76, DER = 200, H1 = amp?.alto ? Math.max(375, amp.alto - 120) : 375, ARR = 22, FR = dd || orr || verCaidas || vista === 'ocioso' ? 90 : proporcion ? 40 : 14, n = curva.fechas.length
  const lineas = LINEAS_PLAN.filter(l => curva[l.k]?.length && (l.k === 'plan' || visibles[l.k])).map(l => ({ ...l, t: `${nombreLinea(l, activo)}${Number.isFinite(finales[l.k]) ? ` ${euros(finales[l.k], 0)}` : ''}`, v: curva[l.k] }))
  const vals = lineas.flatMap(l => l.v).filter(v => Number.isFinite(v) && v > 0)
  if (!vals.length || n < 2) return null
  const lo = Math.min(...vals), hi = Math.max(...vals), L = Math.log
  const x = (i) => IZQ + i / (n - 1) * (W - IZQ - DER)
  const y = (v) => ARR + (1 - (L(Math.max(v, lo)) - L(lo)) / ((L(hi) - L(lo)) || 1)) * (H1 - ARR - 24)
  const ruta = (s, escalon) => {
    const out = []
    s.forEach((v, i) => { if (!Number.isFinite(v)) return; if (escalon && i > 0 && Number.isFinite(s[i - 1]) && s[i - 1] !== v) out.push(`${x(i).toFixed(1)},${y(s[i - 1]).toFixed(1)}`); out.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`) })
    return out.join(' ')
  }
  const etq = separaEtiquetas(lineas.map(l => ({ t: l.t, color: l.color, y: y(l.v[l.v.length - 1]) })), ARR, H1 - 30)
  const anios = []; curva.fechas.forEach((f, i) => { if (i === 0 || f.slice(0, 4) !== curva.fechas[i - 1].slice(0, 4)) anios.push([i, f.slice(0, 4)]) })
  const paso = Math.max(1, Math.ceil(anios.length / Math.max(1, Math.floor((W - IZQ - DER) / 44))))
  // La franja: tramos seguidos dentro (1) / en el ocioso (0).
  const tramos = []
  curva.dentro.forEach((d, i) => { const u = tramos[tramos.length - 1]; if (u && u.d === d) u.h = i; else tramos.push({ d, i, h: i }) })
  const yF = H1 + 8 + (filaBotones ? 26 : 0), ancho1 = n > 1 ? (W - IZQ - DER) / (n - 1) : 0
  // §315: las caídas: tu plan (zona roja) y los Buy&Hold visibles (línea fina de su color); escala de 0 % arriba a un múltiplo redondo abajo.
  const cP = curva.caidas?.plan || []
  const lineasC = verCaidas ? LINEAS_PLAN.filter(l => l.k !== 'plan' && l.k !== 'aportado' && visibles[l.k] && curva[l.k]?.length && curva.caidas[l.k]?.length).map(l => ({ ...l, t: nombreLinea(l, activo), v: curva.caidas[l.k] })) : []
  const minC = verCaidas ? Math.min(-0.05, ...cP.filter(Number.isFinite), ...lineasC.flatMap(l => l.v.filter(Number.isFinite))) : 0
  const pasoC = minC < -0.6 ? 0.2 : minC < -0.3 ? 0.1 : 0.05, fondoC = Math.floor(minC / pasoC - 1e-9) * pasoC
  const yC = (d) => yF + Math.min(0, Number.isFinite(d) ? d : 0) / fondoC * FR
  const iPeor = cP.reduce((m, d, i) => Number.isFinite(d) && d < (cP[m] ?? 0) ? i : m, 0)
  const marcasC = []; for (let t = 0; t >= fondoC - 1e-9; t -= pasoC) marcasC.push(Math.round(t * 100) / 100)
  const pasa = (e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round((e.clientX - r.left) / Math.max(1, r.width) * (n - 1)); setHov(Math.max(0, Math.min(n - 1, i))) }
  const botonF = (k, t, tit) => <button type="button" data-franja-vista={k} aria-pressed={vista === k} title={tit} onClick={() => setVistaF(k)} style={{ ...S.boton, padding: '1px 8px', fontSize: 12, ...(vista === k ? { background: C.azul, color: B.titulo, border: `1px solid ${C.azul}` } : { color: B.secundario }) }}>{t}</button>
  const resumen = `Cómo crece tu dinero, en escala logarítmica, del ${fechaCorta(curva.fechas[0])} al ${fechaCorta(curva.fechas[n - 1])}: ` + lineas.map(l => `${nombreLinea(LINEAS_PLAN.find(x => x.k === l.k), activo)} termina en ${euros(Number.isFinite(finales[l.k]) ? finales[l.k] : l.v[l.v.length - 1], 0)}`).join('; ') + '.'
  return (
    <div ref={ref} style={{ width: '100%', marginTop: 6, position: 'relative' }}>
      {filaBotones && <div data-franja-botones style={{ position: 'absolute', left: IZQ, top: H1 + 4, display: 'flex', alignItems: 'center', gap: 4 }}>
        {conBotones ? <>{opsF.includes('caidas') && botonF('caidas', 'Caídas', 'Cuánto está tu plan por debajo de su máximo, cada día')}
          {opsF.includes('donde') && botonF('donde', 'Dónde está tu dinero', 'Cada día, qué parte de tu dinero está en valores, en el ocioso y en liquidez')}
          {opsF.includes('ocioso') && botonF('ocioso', 'Dinero ocioso', franjas?.ocioso ? 'Cada día, si el dinero ocioso estaba dentro (la regla se cumplía) o esperando' : 'Qué parte de tu dinero está en valores y cuál en el ocioso, cada día')}</>
          : <span style={{ fontSize: 12, color: B.secundario }}>Caídas desde el máximo</span>}
        {verCaidas ? <Ayuda texto={AYUDA_PLAN.caidas} etiqueta="Caídas"/> : dd || orr ? <Ayuda texto={dd ? franjas.ayudaDonde : franjas.ayudaOcioso} etiqueta={dd ? 'Dónde está tu dinero' : 'Dinero ocioso'}/> : null}
      </div>}
      <svg data-grafico="plan" width={W} height={yF + FR + (dd || orr || verCaidas || proporcion ? 22 : 4)} role="img" aria-label={resumen} style={{ display: 'block', fontFamily: B.letra }}>
        <text data-escala="log" x={4} y={12} fontSize={12} fill={B.apagado}>escala logarítmica</text>
        {marcasLog(lo, hi).map((t, k) => <g key={k}><line x1={IZQ} x2={W - DER} y1={y(t)} y2={y(t)} stroke={C.rejilla}/><text x={IZQ - 6} y={y(t) + 4} textAnchor="end" fontSize={12} fill={B.apagado}>{euros(t, 0)}</text></g>)}
        {anios.filter((_, k) => k % paso === 0).map(([i, a]) => <text key={a} x={x(i)} y={H1 - 6} fontSize={12} fill={B.apagado}>{a}</text>)}
        {[...lineas].reverse().map(l => <polyline key={l.k} data-linea={l.k} points={ruta(l.v, l.escalon)} fill="none" stroke={l.color} strokeWidth={l.ancho} strokeLinejoin="round"/>)}
        {/* §288: los eventos sobre la curva de «Tu plan» (los tipos con su casilla encendida en la leyenda); al pasar el ratón, qué pasó. */}
        {(curva.eventos || []).filter(e => visibles[`ev_${e.tipo}`] && Number.isFinite(curva.plan?.[e.i])).map((e, k) => <MarcaEvento key={k} e={e} cx={x(e.i)} cy={y(curva.plan[e.i])} fecha={curva.fechas[e.i]}/>)}
        {etq.map(e => <text key={e.t} data-etiqueta={e.t} x={W - DER + 8} y={e.y + 4} fontSize={12} fill={e.color} fontWeight={e.color === AZUL ? 700 : 400}>{e.t}</text>)}
        {dd ? <FranjaDonde dd={dd} curva={curva} x={x} yF={yF} FR={FR} IZQ={IZQ} W={W - DER} hov={hov} onHov={setHov} pasa={pasa}/>
        : orr ? <FranjaReglaOcioso o={orr} curva={curva} x={x} yF={yF} FR={FR} IZQ={IZQ} W={W - DER} hov={hov} onHov={setHov} pasa={pasa}/>
        : verCaidas ? <g data-franja-caidas={n}>
          {marcasC.map(t => <g key={t}><line x1={IZQ} x2={W - DER} y1={yC(t)} y2={yC(t)} stroke={C.rejilla}/><text x={IZQ - 6} y={yC(t) + 4} textAnchor="end" fontSize={11} fill={B.apagado}>{t ? pct(t, 0) : '0 %'}</text></g>)}
          <polygon data-caidas-plan points={`${x(0).toFixed(1)},${yF} ${cP.map((d, i) => `${x(i).toFixed(1)},${yC(d).toFixed(1)}`).join(' ')} ${x(n - 1).toFixed(1)},${yF}`} fill={ROJO} fillOpacity={0.35} stroke={ROJO} strokeWidth={1} strokeLinejoin="round"/>
          {lineasC.map(l => <polyline key={l.k} data-caidas-linea={l.k} points={l.v.map((d, i) => `${x(i).toFixed(1)},${yC(d).toFixed(1)}`).join(' ')} fill="none" stroke={l.color} strokeWidth={1} strokeLinejoin="round"/>)}
          {cP[iPeor] < 0 && <g data-peor-caida={cP[iPeor]}><circle cx={x(iPeor)} cy={yC(cP[iPeor])} r={3} fill={ROJO}/>
            <text x={x(iPeor) > W - DER - 170 ? x(iPeor) - 6 : x(iPeor) + 6} y={Math.min(yC(cP[iPeor]) + 4, yF + FR - 2)} textAnchor={x(iPeor) > W - DER - 170 ? 'end' : 'start'} fontSize={12} fontWeight={700} fill={ROJO}>{`${pct(cP[iPeor], 2)} · ${fechaCorta(curva.fechas[iPeor])}`}</text></g>}
          {hov != null && <><line x1={x(hov)} x2={x(hov)} y1={yF} y2={yF + FR} stroke={B.titulo} strokeWidth={1}/>
            <text data-franja-dato x={IZQ} y={yF + FR + 15} textAnchor="start" fontSize={12} fill={B.texto}>{`${fechaCorta(curva.fechas[hov])} · tu plan ${pct(cP[hov] || 0, 1)}${lineasC.map(l => ` · ${l.t} ${pct(l.v[hov] || 0, 1)}`).join('')}`}</text></>}
          <rect x={IZQ} y={yF} width={Math.max(0, W - IZQ - DER)} height={FR} fill="transparent" onMouseLeave={() => setHov(null)} onMouseMove={pasa}/>
        </g>
        : proporcion ? <g data-franja-proporcion={n}>
          <rect x={IZQ} y={yF} width={Math.max(0, W - IZQ - DER)} height={FR} fill={GRIS_FRANJA}/>
          <polygon points={`${x(0).toFixed(1)},${yF + FR} ${curva.dentro.map((d, i) => `${x(i).toFixed(1)},${(yF + FR - Math.max(0, Math.min(1, d || 0)) * FR).toFixed(1)}`).join(' ')} ${x(n - 1).toFixed(1)},${yF + FR}`} fill={AZUL}/>
          <text x={IZQ - 6} y={yF + 10} textAnchor="end" fontSize={11} fill={B.apagado}>100 %</text>
          <text x={IZQ - 6} y={yF + FR} textAnchor="end" fontSize={11} fill={B.apagado}>0 %</text>
          {hov != null && <><line x1={x(hov)} x2={x(hov)} y1={yF} y2={yF + FR} stroke={B.titulo} strokeWidth={1}/>
            <text data-franja-dato x={IZQ} y={yF + FR + 15} textAnchor="start" fontSize={12} fill={B.texto}>{`${fechaCorta(curva.fechas[hov])} · en valores ${pct(curva.dentro[hov], 0)} · en el ocioso ${pct(1 - curva.dentro[hov], 0)}`}</text></>}
          <rect x={IZQ} y={yF} width={Math.max(0, W - IZQ - DER)} height={FR} fill="transparent" onMouseLeave={() => setHov(null)} onMouseMove={pasa}/>
        </g>
        : <g data-franja={tramos.length}>{tramos.map((t, k) => <rect key={k} data-dentro={t.d} x={x(t.i) - (t.i ? ancho1 / 2 : 0)} width={Math.max(0.5, (t.h - t.i) * ancho1 + (t.i ? ancho1 / 2 : 0) + (t.h < n - 1 ? ancho1 / 2 : 0))} y={yF} height={FR} fill={t.d ? AZUL : GRIS_FRANJA}/>)}</g>}
      </svg>
      {dd && <LeyendaDonde dd={dd} izq={IZQ}/>}{orr && <LeyendaReglaOcioso o={orr} izq={IZQ}/>}
    </div>
  )
}
// §346 · «Dónde está tu dinero» dentro del gráfico «Cómo crece»: valores (o cada parte), ocioso y liquidez apilados, de 0 a 100 %, con la
// misma x que las curvas (cada día en su fecha). dd = { donde (detalle.donde), ocioso (símbolo) }.
const nomOc = (s) => s === 'LIQUIDEZ' ? 'liquidez' : nombreOcioso(s)
function FranjaDonde({ dd, curva, x, yF, FR, IZQ, W, hov, onHov, pasa }) {
  const { donde } = dd, iDe = new Map(curva.fechas.map((f, i) => [f, i]))
  const pts = donde.fechas.map((f, j) => [iDe.get(f), donde.dias[j]]).filter(([i]) => i != null)
  const paso = Math.max(1, Math.ceil(pts.length / 700)), q = pts.filter((_, k) => k % paso === 0 || k === pts.length - 1)
  const y = (f) => yF + (1 - Math.max(0, Math.min(1, f))) * FR
  const banda = (abajo, arriba) => `${q.map(([i, d]) => `${x(i).toFixed(1)},${y(arriba(d)).toFixed(1)}`).join(' ')} ${[...q].reverse().map(([i, d]) => `${x(i).toFixed(1)},${y(abajo(d)).toFixed(1)}`).join(' ')}`
  const sinOc = dd.ocioso === 'LIQUIDEZ', jDe = new Map(pts.map(([i, d]) => [i, d])), d = hov != null ? jDe.get(hov) : null
  return (
    <g data-franja-donde={pts.length} data-grafico="donde-esta">
      {donde.bloques ? donde.bloques.map((b, k) => <polygon key={b.n} data-banda={`bloque-${b.n}`} points={banda(z => z.bq.slice(0, k).reduce((t, v) => t + v, 0), z => z.bq.slice(0, k + 1).reduce((t, v) => t + v, 0))} fill={colorBloque(b.n)} opacity={0.85}/>)
        : <polygon data-banda="valores" points={banda(() => 0, z => z.valores)} fill={AZUL} opacity={0.85}/>}
      <polygon data-banda="ocioso" points={banda(z => z.valores, z => z.valores + z.ocioso)} fill={C.amarillo} opacity={0.6}/>
      <polygon data-banda="liquidez" points={banda(z => z.valores + z.ocioso, () => 1)} fill={GRIS_FRANJA} opacity={0.8}/>
      {[0, 0.5, 1].map(t => <text key={t} x={IZQ - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={B.apagado}>{pct(t, 0)}</text>)}
      {d && <><line x1={x(hov)} x2={x(hov)} y1={yF} y2={yF + FR} stroke={B.titulo} strokeWidth={1}/>
        <text data-franja-dato x={IZQ} y={yF + FR + 15} fontSize={12} fill={B.texto}>{`${fechaCorta(curva.fechas[hov])} · en valores ${pct(d.valores, 0)}${donde.bloques ? ` (${donde.bloques.map((b, k) => `parte ${b.n} ${pct(d.bq[k], 0)}`).join(', ')})` : ''}${sinOc ? '' : ` · en el ocioso ${pct(d.ocioso, 0)}`} · en liquidez ${pct(d.liquidez, 0)}`}</text></>}
      <rect x={IZQ} y={yF} width={Math.max(0, W - IZQ)} height={FR} fill="transparent" onMouseLeave={() => onHov(null)} onMouseMove={pasa}/>
    </g>
  )
}
const cuadro = (color, op = 1) => <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: color, opacity: op, marginRight: 5 }}/>
function LeyendaDonde({ dd, izq }) {
  const { donde } = dd, m = donde.media, sinOc = dd.ocioso === 'LIQUIDEZ'
  return (
    <div data-leyenda-donde style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 12, color: B.secundario, marginLeft: izq, marginTop: 2 }}>
      {donde.bloques ? donde.bloques.map(b => <span key={b.n} data-leyenda-bloque={b.n}>{cuadro(colorBloque(b.n), 0.85)}parte {b.n} · {pct(b.media, 0)} de media</span>)
        : <span>{cuadro(AZUL, 0.85)}en valores · {pct(m.valores, 0)} de media</span>}
      {!sinOc && <span>{cuadro(C.amarillo, 0.6)}en el ocioso ({nomOc(dd.ocioso)}) · {pct(m.ocioso, 0)}</span>}
      <span>{cuadro(GRIS_FRANJA, 0.8)}en liquidez · {pct(m.liquidez, 0)}</span>
    </div>
  )
}
// §346 · «Dinero ocioso» con su regla, dentro del gráfico: cada día en el ocioso (regla cumplida), esperando o sin dinero libre.
function FranjaReglaOcioso({ o, curva, x, yF, FR, IZQ, W, hov, onHov, pasa }) {
  const iDe = new Map(curva.fechas.map((f, i) => [f, i])), tramos = []
  o.dias.forEach((v, j) => { const i = iDe.get(o.fechas[j]); if (i == null) return; const t = tramos[tramos.length - 1]; if (t && t.v === v) t.h = i; else tramos.push({ v, d: i, h: i }) })
  const ancho1 = curva.fechas.length > 1 ? x(1) - x(0) : 0, estado = hov != null ? o.dias[o.fechas.indexOf(curva.fechas[hov])] : null
  const txt = (v) => v === 1 ? `en ${nomOc(o.dentro)}` : v === 2 ? `esperando en ${nomOc(o.fuera)}` : 'sin dinero libre'
  return (
    <g data-franja-regla-ocioso={tramos.length} data-grafico="ocioso-regla">
      {tramos.map((t, k) => <rect key={k} x={x(t.d) - (t.d ? ancho1 / 2 : 0)} y={yF} width={Math.max(0.5, x(t.h) - x(t.d) + ancho1)} height={FR} fill={COLOR_OCIOSO_REGLA[t.v]} opacity={t.v ? 0.85 : 0.35}/>)}
      {estado != null && <><line x1={x(hov)} x2={x(hov)} y1={yF} y2={yF + FR} stroke={B.titulo} strokeWidth={1}/>
        <text data-franja-dato x={IZQ} y={yF + FR + 15} fontSize={12} fill={B.texto}>{`${fechaCorta(curva.fechas[hov])} · ${txt(estado)}`}</text></>}
      <rect x={IZQ} y={yF} width={Math.max(0, W - IZQ)} height={FR} fill="transparent" onMouseLeave={() => onHov(null)} onMouseMove={pasa}/>
    </g>
  )
}
function LeyendaReglaOcioso({ o, izq }) {
  return (
    <div data-leyenda-ocioso-regla style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 12, color: B.secundario, marginLeft: izq, marginTop: 2 }}>
      {[[1, `en ${nomOc(o.dentro)}`, o.enDentro], [2, `esperando en ${nomOc(o.fuera)}`, o.esperando], [0, 'sin dinero libre', o.sin]].map(([v, t, p]) => <span key={v}>{cuadro(COLOR_OCIOSO_REGLA[v], v ? 0.85 : 0.35)}{t} · {pct(p, 0)} de los días</span>)}
    </div>
  )
}
// §288: una marca de evento: rombo (vuelve a los pesos), triángulo (regla, compra ▲, venta ▼) o círculo (impuestos), con su tooltip.
const COLOR_EVENTO = { volver: C.cian, regla: C.naranja, impuesto: C.amarillo, compra: C.verde, venta: C.rojo }
const SIMBOLO_EVENTO = { volver: '◆', regla: '▲', impuesto: '●', compra: '▲', venta: '▼' }
function MarcaEvento({ e, cx, cy, fecha }) {
  const c = COLOR_EVENTO[e.tipo], tip = `${fechaCorta(fecha)} · ${e.titulo}\n${e.texto}`
  const forma = e.tipo === 'impuesto' ? <circle cx={cx} cy={cy} r={4.5} fill={c}/>
    : e.tipo === 'volver' ? <rect x={cx - 4.5} y={cy - 4.5} width={9} height={9} transform={`rotate(45 ${cx} ${cy})`} fill={c}/>
    : e.tipo === 'venta' ? <path d={`M${cx},${cy + 6} L${cx - 5},${cy - 3} L${cx + 5},${cy - 3}Z`} fill={c}/> : <path d={`M${cx},${cy - 6} L${cx - 5},${cy + 3} L${cx + 5},${cy + 3}Z`} fill={c}/>
  return <g data-evento={e.tipo} style={{ cursor: 'help' }}><title>{tip}</title><circle cx={cx} cy={cy} r={9} fill="transparent"/>{forma}</g>
}
// §57: cada línea que se puede ocultar lleva su casilla; Tu plan, no.
function Leyenda({ curva, activo = null, visibles = LINEAS_DEFECTO, onMarca = null, proporcion = false, conOcioso = true, franjas = null }) {
  const [vistaF] = useVistaFranja(), vistaL = vistaFranja(curva, conOcioso, vistaF, franjas), verCaidas = vistaL === 'caidas', verTira = vistaL === 'ocioso' && !franjas?.regla   // §315, §344
  const muestra = (l) => <svg width="30" height="10" aria-hidden="true"><line x1="1" x2="29" y1="5" y2="5" stroke={l.color} strokeWidth={l.ancho}/></svg>
  return (
    <div data-leyenda style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', fontSize: 12, color: B.secundario, marginTop: 6, alignItems: 'center' }}>
      {LINEAS_PLAN.filter(l => curva[l.k]?.length).map(l => l.k === 'plan' ? <span key={l.k} data-muestra={l.k} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{muestra(l)}{nombreLinea(l, activo)}</span>
        : <label key={l.k} data-muestra={l.k} style={{ display: 'inline-flex', flexDirection: 'row', gap: 6, alignItems: 'center', cursor: 'pointer', margin: 0, padding: 0, fontFamily: B.letra, fontSize: 12, fontWeight: 400, color: B.secundario, letterSpacing: 'normal', textTransform: 'none' }}><input type="checkbox" data-casilla={l.k} checked={!!visibles[l.k]} onChange={e => onMarca?.(l.k, e.target.checked)} style={{ margin: 0, width: 'auto', padding: 0 }}/>{muestra(l)}{nombreLinea(l, activo)}</label>)}
      {verCaidas && <span data-leyenda-caidas style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 14, height: 10, background: ROJO, opacity: 0.6, display: 'inline-block' }}/>caídas de tu plan desde su máximo</span>}
      {verTira && curva.dentro?.length > 0 && <><span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 14, height: 10, background: AZUL, display: 'inline-block' }}/>{proporcion ? 'parte en valores' : 'dentro de la acción'}</span>
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 14, height: 10, background: GRIS_FRANJA, display: 'inline-block' }}/>{proporcion ? 'parte en el ocioso' : 'en el ocioso'}</span></>}
      {(curva.eventos || []).length > 0 && <span data-leyenda-eventos style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px 14px', alignItems: 'center' }}><span style={{ color: B.apagado }}>Ver en el gráfico:</span>
        {TIPOS_EVENTO.filter(([k]) => curva.eventos.some(e => e.tipo === k)).map(([k, n]) => <label key={k} data-muestra-evento={k} title={`Marca en la curva cada «${n.toLowerCase()}»; al pasar el ratón por una marca, qué pasó ese día`} style={{ display: 'inline-flex', flexDirection: 'row', gap: 5, alignItems: 'center', cursor: 'pointer', margin: 0, padding: 0, fontFamily: B.letra, fontSize: 12, fontWeight: 400, color: B.secundario }}>
          <input type="checkbox" checked={!!visibles[`ev_${k}`]} disabled={!onMarca} onChange={e => onMarca?.(`ev_${k}`, e.target.checked)} style={{ margin: 0 }}/><span style={{ color: COLOR_EVENTO[k] }}>{SIMBOLO_EVENTO[k]}</span>{n} <span style={{ color: B.apagado }}>({curva.eventos.filter(e => e.tipo === k).length})</span></label>)}</span>}
    </div>
  )
}

// §90: el color de una cifra según su signo (verde si suma, rojo si resta; 0 o sin número, el de siempre).
// §178: los colores de texto escritos tal cual en las piezas del Backtesting (components/backtesting/), y el del tono que los sustituye
// dentro del plan. El navegador guarda el color del style como «color: rgb(r, g, b)»: se busca así (al principio o tras «; », para no
// confundirlo con «background-color»).
const MAPA_PIEZAS = [['#cde5ff', 'texto'], ['#d0e8fa', 'texto'], ['#e0e8f0', 'texto'], ['#c8dff5', 'texto'], ['#b0d0e8', 'secundario'], ['#a8ccdf', 'secundario'], ['#7aabc8', 'secundario'], ['#ffd166', 'cAmarillo'], ['#ff4d6d', 'cRojo']]
const rgbDe = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})`
export const COLORES_PIEZAS = MAPA_PIEZAS.map(([h, k]) => `.bp-mc [style^="color: ${rgbDe(h)}"], .bp-mc [style*="; color: ${rgbDe(h)}"] { color: var(--bd-${k}) !important }`).join('\n')
// §174: alto de la franja de arriba de cada columna («◀ Ocultar el panel» y «Tu dinero / Detalle»), igual en las dos.
const ALTO_BARRA_COL = 40
const colorSigno = (v) => Number.isFinite(v) && v > 0 ? VERDE : Number.isFinite(v) && v < 0 ? ROJO : undefined
// §343: peq = del tamaño de las cifras de la fila del Resumen (las de «Detalle»).
function Cifra({ id, titulo, ayuda, valor, sub, color, peq = false }) {
  return (
    <div data-cifra={id} style={peq ? { background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: 8, padding: '7px 10px', minWidth: 0 } : { flex: '1 1 165px', border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '10px 12px', background: B.fondo, minWidth: 0 }}>
      <div style={{ ...S.secundario, fontSize: peq ? 12 : 13, display: 'flex', alignItems: 'center', gap: 2 }}>{titulo}<Ayuda texto={ayuda} etiqueta={titulo}/></div>
      <div data-valor style={{ fontSize: peq ? 17 : 20, fontWeight: 700, color: color || B.titulo, marginTop: peq ? 0 : 2, overflowWrap: 'anywhere' }}>{valor}</div>
      {sub && <div data-sub style={{ ...S.apagado, marginTop: 2 }}>{sub}</div>}
    </div>
  )
}
const Tarjeta = ({ id, titulo, ayuda, children }) => (
  <div data-tarjeta={id} style={{ ...S.tarjeta, marginTop: 16 }}>
    <div style={{ ...S.cabeceraTarjeta, display: 'flex', alignItems: 'center', gap: 2 }}>{titulo}{ayuda && <Ayuda texto={ayuda} etiqueta={titulo}/>}</div>
    <div style={S.cuerpo}>{children}</div>
  </div>
)

export default function BuilderPlan({ estrategias = [], estrategiaId = null, planId = null, apiFetch, version = null, cargaSimbolos = null, onVolver, onPaso1, onPaso2, salida = null, enlaceTesis = null, deps = null, inicial = null, datosLista = null, onIrAValor = null, tema = 'oscuro', nuevaCon = false, anadirParte = false, nuevo = false, comparar = false }) {
  const tarjetas = useMemo(() => estrategias.filter(esDeTarjetas).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')), [estrategias])
  // §145: el plan admite estrategias de velas diarias y semanales (antes, solo las diarias: de ahí el nombre).
  const diarias = tarjetas
  const deCodigo = useMemo(() => estrategias.filter(esDeCodigo).length, [estrategias])
  // Las pestañas (§54): en `orden`, las claves abiertas: los planes guardados («g<id>») y los nuevos sin guardar («n<k>»); null: se están leyendo. La abierta se edita en a / estId / version;
  // un plan nuevo al que se deja de mirar espera en `edic` (un guardado no: con cambios, antes de irse se pregunta).
  const [planes, setPlanes] = useState(inicial?.planes || null)
  const [falloPlanes, setFalloPlanes] = useState(null)
  // §335: la estrategia de ahora de una pieza (por su id). Va aquí arriba: la usan los ajustes de entrada.
  const estrategiaDe = useCallback((id) => diarias.find(s => String(s.id) === String(id)) || null, [diarias])
  // §335: todo plan se abre como CARTERA ÚNICA (a.cartera): uno guardado en formato 1 (con partes), convertido (ajustesDeCartera); unos
  // ajustes con partes (de las pruebas), pasando por su plan. estId ya no dice nada (la estrategia va en cada pieza): queda vacío.
  const aCartera = (x, estIdViejo) => {
    if (x?.cartera) return { ...AJUSTES_PLAN, ...x }
    try { const p = planDe({ ...AJUSTES_PLAN, ...x }, estrategiaDe(estIdViejo), null, estrategiaDe), r = p && ajustesDeCartera(p).a; if (r) return r } catch (_) {}
    return { ...AJUSTES_PLAN, ...x, cartera: carteraVacia() }
  }
  const deFila = (r) => ({ a: ajustesDeCartera(r.plan).a || { ...AJUSTES_PLAN, cartera: carteraVacia() }, estId: '', version: 'guardada' })
  // Un plan nuevo: con la estrategia pedida («Usar en un plan»), una pieza con ella al 100 %; si no (§335: «+ Nuevo plan»), la cartera vacía.
  const borrador = () => {
    if (inicial?.ajustes) return { a: aCartera(inicial.ajustes, (diarias.find(s => String(s.id) === String(estrategiaId)) || diarias[0])?.id), estId: '', version: 'actual' }
    const est = !nuevo ? diarias.find(s => String(s.id) === String(estrategiaId)) : null
    return { a: { ...AJUSTES_PLAN, cartera: est ? { ...carteraVacia(), piezas: [piezaEstrategiaNueva('e1', 100, String(est.id))] } : carteraVacia() }, estId: '', version: 'actual' }
  }
  // §335: «Añadir como parte a «X»»: la estrategia como pieza nueva de su cartera (null si ya la tiene: solo se abre).
  const conPieza = (d, id) => { const cc = d.a.cartera || carteraVacia(); return cc.piezas.some(p => p.tipo === 'estrategia' && String(p.estId) === String(id)) ? null : { ...d, a: { ...d.a, cartera: anadePieza(cc, 'estrategia', { estId: String(id) }) } } }
  const base = baseNueva   // lo que tenía un plan nuevo al crearlo (para saber si tiene cambios)
  const inicio = useMemo(() => {
    const r = inicial?.pestana && (inicial.planes || []).find(p => claveDe(p.id) === inicial.pestana)
    if (r) return { clave: inicial.pestana, ...deFila(r) }
    if (inicial?.pestana?.startsWith('n')) return { clave: inicial.pestana, ...borrador() }
    if (inicial?.planes) {
      const e = eligeEntrada({ planes: inicial.planes, orden: inicial.orden || ordenInicial(null, inicial.planes), estrategiaId, planId, fotoDe: fotoDelPlan })
      const x = e.clave && inicial.planes.find(p => claveDe(p.id) === e.clave)
      if (x) return { clave: e.clave, ...deFila(x) }
      return { clave: e.nuevo ? 'n1' : null, ...borrador() }
    }
    return { clave: null, ...borrador() }
  }, [])
  const [nuevas, setNuevas] = useState(() => inicial?.nuevas || (inicio.clave?.startsWith('n') ? [{ clave: inicio.clave, nombre: 'Plan nuevo', base: base(inicio) }] : []))
  const [orden, setOrden] = useState(() => inicial?.orden || (inicial?.planes ? [...new Set([...ordenInicial(null, inicial.planes), ...nuevas.map(x => x.clave), ...(inicio.clave ? [inicio.clave] : [])])] : null))
  const [actual, setActual] = useState(inicio.clave)
  const [estId, setEstId] = useState(inicio.estId)
  const [a, setA] = useState(inicio.a)
  const [cualVersion, setCualVersion] = useState(inicio.version)   // en un plan guardado: 'guardada' (la foto del plan) o 'actual' (la estrategia de ahora)
  const edic = useRef({}), cuentaNuevas = useRef(1), ultimasIds = useRef(null)
  const fila = actual?.startsWith('g') ?(planes || []).find(p => `g${p.id}` === actual) || null : null
  const fotoG = fila ? fotoDelPlan(fila.plan) : null
  // §335: lo que antes era la estrategia del bloque 1 es la de la PRIMERA pieza con estrategia de la cartera (p1).
  const c = a.cartera || CARTERA_VACIA, ests = (c.piezas || []).filter(p => p.tipo === 'estrategia'), p1 = ests[0] || null
  const estIdP1 = String(p1?.estId ?? '')
  const estrategiaActual = p1 ? estrategiaDe(p1.estId) : null
  const usaGuardada = !!p1?.foto && String(p1.foto.id) === estIdP1
  const estrategia = p1 ? estrategiaBloque(p1, estrategiaDe) : null
  const estBorrada = !!fotoG && String(fotoG.id) === estIdP1 && !estrategias.some(s => String(s.id) === estIdP1)   // §60: se borró; el plan sigue con su copia
  const cambia = (k, v) => setA(x => ({ ...x, [k]: v }))
  const [otroForzado, setOtroForzado] = useState(false)
  // §187: los bloques extra: { id: plegado (false) / abierto } (de entrada, abierto) y { id: su lista de valores abierta }.
  const [extraAbiertos, setExtraAbiertos] = useState({})
  const [valoresExtra, setValoresExtra] = useState({})
  const previosParte = useRef({})   // §283: { 'clave:tipo': lo que tenía esa parte con ese tipo } (para recuperarlo al volver; solo en pantalla)
  const [ejemploPesos, setEjemploPesos] = useState(null)   // §199: { id del bloque, ejemplo } a la espera de «Sí, cargarlo»
  // §189: «Tu dinero», plegado en una línea en los planes guardados y abierto en los nuevos (por plan; solo en pantalla).
  const [dineroAb, setDineroAb] = useState({})
  const [bloqueAbierto, setBloqueAbierto] = useState(true)   // §142: la fila del bloque de «Cartera», abierta o plegada (solo en pantalla)
  // §189: el ancho del panel de la izquierda (null = el de siempre: hasta 520 px).
  const [anchoIzq, setAnchoIzq] = useState(() => { try { const v = Number(localStorage.getItem(CLAVE_ANCHO)); return v >= ANCHO_MIN && v <= ANCHO_MAX ? v : null } catch (_) { return null } })
  const izqRef = useRef(null)
  const arrastraBorde = (e) => {
    e.preventDefault()
    const x0 = izqRef.current?.getBoundingClientRect?.().left ?? 0
    const mueve = (ev) => setAnchoIzq(Math.round(Math.max(ANCHO_MIN, Math.min(ANCHO_MAX, ev.clientX - x0))))
    const suelta = () => { window.removeEventListener('mousemove', mueve); window.removeEventListener('mouseup', suelta); document.body.style.userSelect = ''
      setAnchoIzq(v => { try { if (v != null) localStorage.setItem(CLAVE_ANCHO, String(v)) } catch (_) {} return v }) }
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', mueve); window.addEventListener('mouseup', suelta)
  }
  const anchoNormal = () => { setAnchoIzq(null); try { localStorage.removeItem(CLAVE_ANCHO) } catch (_) {} }
  const dineroAbierto = dineroAb[actual] ?? inicial?.dineroAbierto ?? !String(actual || '').startsWith('g')   // §189
  const otroOcioso = otroForzado || !OCIOSOS_FIJOS.some(([k]) => k === a.ocioso)
  const setOtroOcioso = setOtroForzado
  const [cambio, setCambio] = useState(inicial?.cambio || null)   // { cambiada, borrada } del plan guardado abierto
  const [pregunta, setPregunta] = useState(inicial?.pregunta || null)   // la ventana «Tienes cambios sin guardar…»: { tipo, … }, lo que se hará después (ejecuta)
  const [tras, setTras] = useState(null)   // lo que toca hacer tras guardar o descartar, ya con el estado al día
  const [ventana, setVentana] = useState(inicial?.ventana || null)   // la ventana del nombre: 'nuevo' (guardar un plan nuevo) o { duplica: clave }
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [borrando, setBorrando] = useState(inicial?.borrando || null)   // la clave del plan que pide «¿Borrar?»
  const [avisoPlan, setAvisoPlan] = useState(inicial?.avisoPlan || null)   // el plan pedido desde una tesis ya no existe
  const [falloPestanas, setFalloPestanas] = useState(false)
  const [finales, setFinales] = useState(inicial?.finales || {})   // { id: € al final }, de los planes ya calculados: para «+ Añadir plan»
  const [guardando, setGuardando] = useState(false)
  const [falloGuardar, setFalloGuardar] = useState(null)
  const [simbolos, setSimbolos] = useState(inicial?.simbolos || ['AAPL', 'GLD', 'QQQ'])
  const [calc, setCalc] = useState({ calculando: !!inicial?.calculando, resultado: inicial?.resultado || null, error: inicial?.error || null })
  const [todasPruebas, setTodasPruebas] = useState(inicial?.pruebas || null)
  // §57: las líneas marcadas del gráfico, recordadas en este navegador (si no se puede leer o escribir, las de por defecto).
  const [lineasVisibles, setLineasVisibles] = useState(inicial?.lineas || LINEAS_DEFECTO)
  useEffect(() => { if (inicial?.lineas) return; try { const g = JSON.parse(window.localStorage.getItem(CLAVE_LINEAS)); if (g && typeof g === 'object') setLineasVisibles({ ...LINEAS_DEFECTO, ...g }) } catch (_) {} }, [])
  const marcaLinea = (k, si) => { const x = { ...lineasVisibles, [k]: si }; setLineasVisibles(x); try { window.localStorage.setItem(CLAVE_LINEAS, JSON.stringify(x)) } catch (_) {} }
  const [resPrueba, setResPrueba] = useState(inicial?.resultadoPrueba || null)
  // §84: con «Una lista», la columna derecha tiene dos pestañas: «Tu dinero» y «La cartera por dentro» (boceto C). Solo de la vista.
  // §165: el panel de la izquierda plegado o no, recordado en este navegador.
  const [panelOculto, setPanelOculto] = useState(!!inicial?.panelOculto)
  // §284: la clave del plan nuevo (de «+ Nuevo plan») que aún no ha elegido «📦 Buy&Hold» o «⚙ Con una estrategia».
  const [eligeTipo, setEligeTipo] = useState(() => inicial?.eligeTipo !== undefined ? inicial.eligeTipo : nuevo && inicio.clave?.startsWith('n') ? inicio.clave : null)
  const [asiAbierto, setAsiAbierto] = useState(() => { if (inicial?.asiAbierto != null) return inicial.asiAbierto; try { return localStorage.getItem(CLAVE_ASI) === '1' } catch (_) { return true } })   // §342: plegado de entrada (sin navegador, abierto)
  const ponAsi = (v) => { setAsiAbierto(v); try { localStorage.setItem(CLAVE_ASI, v ? '1' : '0') } catch (_) {} }
  useEffect(() => { if (inicial?.panelOculto != null) return; try { if (window.localStorage.getItem(CLAVE_PANEL) === '1') setPanelOculto(true) } catch (_) {} }, [])
  const ponPanelOculto = (x) => { setPanelOculto(x); try { window.localStorage.setItem(CLAVE_PANEL, x ? '1' : '0') } catch (_) {} }
  // §128: «Comparar planes». comparando: se ve la comparación en lugar del plan abierto (que sigue con sus cambios). Lo elegido, recordado
  // en este navegador (CLAVE_COMPARAR); el modo del gráfico (null = el de por defecto), solo en esta visita. resComp: { id: estado de su cálculo }.
  const [comparando, setComparando] = useState(!!inicial?.comparando || !!comparar)   // §140: comparar: se entra comparando (desde la portada de Planes)
  // §169: copias: ids de las estrategias con las que se compara el plan abierto (copias sin guardar; ver copiasComp).
  const [comp, setComp] = useState(() => ({ elegidos: inicial?.compararElegidos || null, refs: REFS_COMPARAR.map(r => r.id), log: true, modo: null, plegado: !!inicial?.compararPlegado, copias: inicial?.compararCopias || [], conAhora: !!inicial?.compararAhora, vista: inicial?.compararVista || null }))
  const [resComp, setResComp] = useState(inicial?.resComp || {})
  // §80: «Una lista». Lo que se guarda va en a.lista (lib/planes/lista.js); esto es solo de la vista (buscar, ★, la lista de la Watchlist, qué está desplegado).
  const [vistaLista, setVistaLista] = useState({ busca: '', favs: false, lista: '', seccion: { mode: true, strats: false }, universoDatos: {} })
  // §154: el selector de valores, plegado en una línea («AAPL», «12 valores · …») con «Cambiar ▾»; null = lo de por defecto (abierto solo
  // si aún no hay ningún valor marcado). primeros: los marcados al abrirlo, que salen arriba de la lista (no saltan al marcar o desmarcar).
  const [valoresAbiertos, setValoresAbiertos] = useState(inicial?.valoresAbiertos ?? null)
  const [primeros, setPrimeros] = useState(null)
  const ponVista = (k) => (v) => setVistaLista(x => ({ ...x, [k]: typeof v === 'function' ? v(x[k]) : v }))
  const ponLista = (k) => (v) => setA(x => ({ ...x, lista: { ...x.lista, [k]: typeof v === 'function' ? v(x.lista[k]) : v } }))
  // §144: un solo selector de valores (sin «Una acción / Una lista»). Lo que se guarda no cambia: con UN valor de la lista manual y
  // el plan es el de «una acción» de siempre (donde: 'accion', activo); con varios o con el Nasdaq-100, el de «una lista». Solo se decide
  // al tocar los valores o el universo: un plan guardado se abre como está. §153: los filtros del plan (a.filtros, del catálogo) NO lo
  // convierten en lista: con un valor conservan el apalancamiento y «Compra más acción» (solo un filtro del panel antiguo, ya retirado, lo haría).
  const ponValores = (k) => (v) => setA(x => {
    const l0 = x.donde === 'lista' ? x.lista : listaDeAccion(x), l = { ...l0, [k]: typeof v === 'function' ? v(l0[k]) : v }
    const uno = (l.universo || 'manual') === 'manual' && (l.simbolos || []).length === 1 && !hayFiltrosActivos(l.filtros || [])
    return uno ? { ...x, lista: l, donde: 'accion', activo: l.simbolos[0] } : { ...x, lista: l, donde: 'lista' }
  })
  const vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  // §50: la columna de ajustes fija al bajar. En la app se desplaza la VENTANA, pero entre la columna y la ventana hay contenedores con
  // overflow que no se desplazan nunca (esta página, .content y .main de pages/index.js), y un sticky se pega al más cercano: no se movía
  // nada. Así que en escritorio (≥ 1000 px) esta página es la que se desplaza, con el alto de la ventana menos lo que tiene encima (la
  // cabecera de la app y, si sale, el aviso de configuración: se mide aquí, `arriba`), y la columna se pega a ella. Sin tocar index.js.
  const pagina = useRef(null)
  const [arriba, setArriba] = useState(null)
  useEffect(() => {
    const el = pagina.current; if (!el || typeof window === 'undefined') return
    const mide = () => { const t = Math.round(el.getBoundingClientRect().top + window.scrollY); if (t >= 0) setArriba(t) }
    mide()
    window.addEventListener('resize', mide)
    return () => window.removeEventListener('resize', mide)
  }, [])
  // §50: el token, el vigente en cada llamada (y renovado ante 401/403), no el del momento de montar: ctxConSesion (lib/supabase.js).
  const ctx = useMemo(() => deps?.ctx || (hayConfigSupabase() ? ctxConSesion() : null), [deps])
  const nombre = estrategia?.name || 'tu estrategia'

  // El plan de los ajustes de ahora; sus errores (los del motor) y, sin errores, la clave que dispara el cálculo.
  // §335: el plan es la CARTERA (formato 2): planG se guarda; pet = lo que se pide a /api/plan (peticionesCartera: con listas, la petición
  // de candidatos de cada pieza con su parte del dinero). unaEst: una sola estrategia al 100 % (la pantalla de «una acción» o «una lista»).
  const unaEst = (c.piezas || []).length === 1 && !!p1, multi = !unaEst, sin1 = !p1
  const a1 = p1 ? { ...a, activo: p1.activo, donde: p1.donde, lista: p1.lista, velas: p1.velas, filtros: p1.filtros, ocioso: p1.ocioso, ociosoRegla: p1.ociosoRegla, aportacionDentro: p1.aportacionDentro, apalancamiento: p1.apalancamiento } : a
  const planG = useMemo(() => planDeCartera(a, null, estrategiaDe), [a, estrategiaDe])
  const plan = planG
  const planMotor = useMemo(() => comoMotor(planG), [planG])
  // §294: los indicadores de la estrategia en las velas de «Detalle»: con UNA sola pieza de estrategia y velas diarias (con varias, no se sabe
  // de cuál es cada valor; con semanales, las velas del gráfico son diarias).
  const soloUnaEst = ests.length === 1, velasPlanD = p1 ? velasDelPlan(p1, estrategia) : 'diarias'
  const estrategiaVelas = useMemo(() => {
    const def = estrategia?.definition
    if (sin1 || !def || def.tipo !== 'editor' || !soloUnaEst || velasPlanD === 'semanales') return null
    let p = {}; try { p = estrategia.params ? (typeof estrategia.params === 'string' ? JSON.parse(estrategia.params) : estrategia.params) : {} } catch (_) {}
    try { return { def, valores: valoresDeDef(def, p) } } catch (_) { return null }
  }, [estrategia, sin1, soloUnaEst, velasPlanD])
  // §335: una pieza con estrategia sin elegir: «falta elegir la estrategia» (no el texto técnico del motor sobre su foto).
  const errores = useMemo(() => validaPlan(planG).map(t => String(t).replace(/la estrategia tiene que ser una de tarjetas \(su foto: [^)]*\)\./,'falta elegir la estrategia.')), [planG])
  const enLista = unaEst && p1.donde === 'lista'
  // §111: con el Nasdaq-100, lo que hay en la base (universo_screener y universo_miembros), leído al elegirlo, como en el Backtesting (una
  // vez por universo; si falló, o tras «Regenerar universo», que lo vacía, se vuelve a leer). §335: el de cada pieza con lista.
  const universoLista = enLista ? (p1.lista?.universo || 'manual') : 'manual'
  const universoDatos = vistaLista.universoDatos
  const universosEst = ests.filter(p => p.donde === 'lista').map(p => p.lista?.universo || 'manual')
  const universoPendiente = universosEst.find(u => nDeUniverso(u) && !(universoDatos[u] && !universoDatos[u].error)) || null
  useEffect(() => {
    const u = universoPendiente, n = u ? nDeUniverso(u) : null
    if (!n || !ctx) return
    let v = true
    cargaUniversoMc(n, { url: ctx.url, headers: ctx.headers, fetch: ctx.fetch, regla: reglaDeUniverso(u) })
      .then(d => { if (v) setVistaLista(x => ({ ...x, universoDatos: { ...x.universoDatos, [u]: d } })) })
      .catch(e => { if (v) setVistaLista(x => ({ ...x, universoDatos: { ...x.universoDatos, [u]: { error: e.message || 'No se pudo leer el universo.' } } })) })
    return () => { v = false }
  }, [universoPendiente, ctx])
  // §275: las vistas del screener (para elegir una como valores) y, con una elegida, la lista de cada lunes (/api/replay-vista, como el
  // Replay; desde la primera foto: el periodo del plan se recorta luego). Una vez por vista; también las de «Comparar planes».
  const [vistasScr, setVistasScr] = useState(inicial?.vistasScreener ?? null)
  useEffect(() => {
    if (vistasScr || !ctx) return
    let v = true
    listarVistasScreener(ctx).then(f => { if (v) setVistasScr(f || []) }).catch(() => { if (v) setVistasScr([]) })
    return () => { v = false }
  }, [ctx, vistasScr])
  const pideSemanasVista = useRef(null)
  if (!pideSemanasVista.current) pideSemanasVista.current = deps?.semanasVista || (async (vista, alReves = null) => {   // §278: alReves = id de un filtro
    const pide = async (desde) => { const r = await api.current('/api/replay-vista', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vista, desde, ...(alReves ? { alReves } : {}) }) }); const j = await r.json().catch(() => null); if (!j) throw new Error(`HTTP ${r.status}`); return j }
    const j = await pide(DESDE_FOTOS)
    return j.error && !(j.semanas || []).length && j.primera && j.primera > DESDE_FOTOS ? pide(j.primera) : j
  })
  const cargandoVistas = useRef(new Set())
  const cargaVista = (u) => {
    if (!esUniversoVista(u) || !vistasScr || cargandoVistas.current.has(u)) return
    const fila = vistasScr.find(x => String(x.id) === String(idDeVista(u)))
    const pon = (d) => { cargandoVistas.current.delete(u); if (vivo.current) setVistaLista(x => ({ ...x, universoDatos: { ...x.universoDatos, [u]: d } })) }
    if (!fila) { pon({ error: 'Esa vista del screener ya no existe: elige otra en «Valores · dónde se aplica».' }); return }
    cargandoVistas.current.add(u)
    pideSemanasVista.current(fila.vista).then(j => pon({ ...j, nombre: fila.nombre, vista: fila.vista })).catch(e => pon({ error: `No se pudo leer la vista «${fila.nombre}» (${e.message}).`, nombre: fila.nombre }))
  }
  const vistasPendientes = universosEst.filter(u => esUniversoVista(u) && !universoDatos[u]).join(',')
  useEffect(() => { if (vistasPendientes) vistasPendientes.split(',').forEach(cargaVista) }, [vistasPendientes, vistasScr])
  const nombreVistaDe = (u) => universoDatos[u]?.nombre || vistasScr?.find(x => String(x.id) === String(idDeVista(u)))?.nombre || '…'
  // §335: lo que se pide (con listas, la petición de candidatos de cada pieza; motivo: por qué todavía no se puede pedir).
  const pet = useMemo(() => peticionesCartera({ a, estrategiaDe, wlData: datosLista?.wlData || {}, universoDatos }), [a, estrategiaDe, datosLista?.wlData, universoDatos])
  const motivoCalc = pet.motivo
  const eligiendo = false   // §335: ya no se pregunta «¿Cómo quieres invertir?» (la cartera nueva empieza vacía, con «＋ Añadir»)
  const clave = !actual || errores.length || motivoCalc ? null : JSON.stringify({ plan: pet.plan, ...(pet.cuerpoLista ? { cuerpoLista: pet.cuerpoLista } : {}), ...(pet.cuerposLista ? { cuerposLista: pet.cuerposLista } : {}) })
  const api = useRef(apiFetch); api.current = apiFetch
  // Un plan ya calculado (p. ej., al volver a una pestaña) se enseña sin repetir el cálculo.
  const hechos = useRef(new Map())
  const calculador = useRef(null)
  // §128: la llamada a /api/plan, en un ref para que «Comparar planes» pida con la misma (varios planes a la vez, sin el calculador).
  const pideApi = useRef(null)
  if (!pideApi.current) pideApi.current = deps?.calcula || (async (p, cuerpoLista = null, cuerposLista = null) => {
    const r = await api.current('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: p, curvas: true, libro: true, ...(cuerpoLista ? { cuerpoLista } : {}), ...(cuerposLista ? { cuerposLista } : {}) }) })   // §156/§161: siempre con el libro (la pestaña «Detalle», con lista o con un valor)
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`)
    return j
  })
  if (!calculador.current) {
    const pide = pideApi.current
    // §89: con lista, lo que se pide es { plan, cuerpoLista }; el resultado guarda el plan calculado y su clave.
    calculador.current = creaCalculador({ calcula: async (p) => ({ respuesta: await pide(p.plan, p.cuerpoLista || null, p.cuerposLista || null), plan: comoMotor(p.plan), clave: JSON.stringify(p) }),   // §335
      alEstado: (e) => {
        if (e.resultado) { hechos.current.set(e.resultado.clave || JSON.stringify(e.resultado.plan), e.resultado); if (hechos.current.size > 20) hechos.current.delete(hechos.current.keys().next().value) }
        if (vivo.current) setCalc(c => ({ calculando: e.calculando, resultado: e.resultado || c.resultado, error: e.resultado ? null : e.error ?? c.error }))
      } })
  }
  useEffect(() => {
    // §89: al quedarse sin nada que calcular (p. ej., al pasar a un reparto que con lista aún no se calcula), fuera «Calculando…».
    if (!clave) { calculador.current.cancela(); setCalc(c => c.calculando ? { ...c, calculando: false } : c); return }
    const ya = hechos.current.get(clave)
    if (ya) { calculador.current.cancela(); setCalc({ calculando: false, resultado: ya, error: null }) } else calculador.current.pide(JSON.parse(clave))
  }, [clave])
  useEffect(() => () => calculador.current?.cancela(), [])
  // §278: «Tu plan con un filtro de la vista al revés»: con UNA vista en el bloque 1 (sin otros bloques), un filtro elegido en la tabla de
  // «Tu dinero» (no se guarda). Se piden las listas de cada lunes con ese filtro al revés y se calcula el MISMO plan con ellas (la misma
  // petición de la lista con otra máscara), cuando ha acabado el cálculo de tu plan.
  const [reves, setReves] = useState(inicial?.reves || '')
  const [revesDatos, setRevesDatos] = useState({})
  const [revesRes, setRevesRes] = useState({ clave: null })
  const revesHechos = useRef(new Map())
  const datosVistaPlan = enLista && esUniversoVista(universoLista) ? universoDatos[universoLista] : null
  const opcionesReves = useMemo(() => datosVistaPlan && !datosVistaPlan.error && datosVistaPlan.vista ? filtrosParaReves(datosVistaPlan.vista, datosVistaPlan) : [], [datosVistaPlan])
  const revesOk = opcionesReves.some(o => o.id === reves) ? reves : ''
  const claveRevesDatos = revesOk ? universoLista + '|' + revesOk : null
  useEffect(() => {
    if (!claveRevesDatos || revesDatos[claveRevesDatos]) return
    const d = datosVistaPlan, k = claveRevesDatos, f = revesOk
    const pon = (x) => { if (vivo.current) setRevesDatos(y => ({ ...y, [k]: x })) }
    pideSemanasVista.current(d.vista, f).then(j => pon({ ...j, nombre: d.nombre, vista: d.vista })).catch(e => pon({ error: 'No se pudo leer la vista con el filtro al revés (' + e.message + ').' }))
  }, [claveRevesDatos])
  const datosRev = claveRevesDatos ? revesDatos[claveRevesDatos] : null
  const udRev = useMemo(() => datosRev && !datosRev.error ? { ...universoDatos, [universoLista]: datosRev } : null, [datosRev, universoDatos, universoLista])
  const petRev = useMemo(() => udRev && enLista ? peticionesCartera({ a, estrategiaDe, wlData: datosLista?.wlData || {}, universoDatos: udRev }) : null, [udRev, enLista, a, estrategiaDe, datosLista?.wlData])   // §335
  const distintosRev = datosRev && !datosRev.error && plan?.periodo ? cuentaVista(datosRev.semanas, plan.periodo.desde, plan.periodo.hasta).distintos : 0
  const motivoReves = !revesOk ? null : !datosRev ? 'Leyendo la vista con el filtro al revés…' : datosRev.error
    || (distintosRev > MAX_VALORES_PLAN_VISTA ? 'No se calcula: con ese filtro al revés pasan ' + distintosRev + ' valores distintos en el periodo y como mucho caben ' + MAX_VALORES_PLAN_VISTA + '.' : null)
    || (petRev?.motivo ? String(petRev.motivo).replace('Con la vista del screener no se calcula: ', 'No se calcula: ') : !petRev?.cuerpoLista ? 'No se puede calcular.' : null)
  const claveReves = revesOk && petRev?.cuerpoLista && !motivoReves && clave && !calc.calculando ? JSON.stringify({ plan: petRev.plan, cuerpoLista: petRev.cuerpoLista }) : null
  const pideReves = useRef(null)
  if (!pideReves.current) pideReves.current = deps?.calcula || (async (p, cuerpoLista) => {
    const r = await api.current('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: p, cuerpoLista }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status))
    return j
  })
  useEffect(() => {
    if (!claveReves) return
    const ya = revesHechos.current.get(claveReves)
    if (ya) { setRevesRes(ya); return }
    let v = true
    setRevesRes({ clave: claveReves, calculando: true })
    const p = JSON.parse(claveReves)
    pideReves.current(p.plan, p.cuerpoLista).then(j => { const r = { clave: claveReves, respuesta: j }; revesHechos.current.set(claveReves, r); if (revesHechos.current.size > 10) revesHechos.current.delete(revesHechos.current.keys().next().value); if (v && vivo.current) setRevesRes(r) })
      .catch(e => { if (v && vivo.current) setRevesRes({ clave: claveReves, error: e.message }) })
    return () => { v = false }
  }, [claveReves])
  const textoReves = opcionesReves.find(o => o.id === revesOk)?.texto || ''
  const filaReves = (() => {
    const ev = claveReves && revesRes.clave === claveReves ? revesRes.respuesta?.evaluacion : null
    try { return ev ? filaDeMedidas('VISTA_REVES', nombreReves(textoReves), ev.plan.medidas, ev.plan.ejecucion?.costes?.ordenes) : null } catch (_) { return null }
  })()
  const estadoReves = !revesOk || filaReves ? null : motivoReves || (calc.calculando ? 'Esperando a que acabe el cálculo de tu plan…'
    : revesRes.clave === claveReves && revesRes.error ? 'No se pudo calcular (' + revesRes.error + ').' : 'Calculando… (con muchos valores, medio minuto o más)')
  const cuentaReves = datosRev && !datosRev.error && plan?.periodo ? textoCuenta(cuentaVista(datosRev.semanas, plan.periodo.desde, plan.periodo.hasta)) : ''

  // Los símbolos de la caché (para la acción y el ocioso) y la prueba del paso 2 de la estrategia (con su regla de ahora).
  useEffect(() => { if (!inicial?.simbolos && cargaSimbolos) cargaSimbolos().then(xs => { if (vivo.current && xs?.length) setSimbolos(xs) }).catch(() => {}) }, [])
  // §49: las pruebas de TODAS las estrategias (una lectura) y la regla de ahora de cada una: la etiqueta del desplegable y el aviso.
  useEffect(() => {
    if (inicial?.pruebas || !ctx) return
    listarPruebasUsuario(ctx).then(xs => { if (vivo.current) setTodasPruebas(xs) }).catch(() => { if (vivo.current) setTodasPruebas([]) })
  }, [ctx])
  const estadosLista = useMemo(() => estadosPrueba(tarjetas, todasPruebas), [tarjetas, todasPruebas])
  const pruebas = useMemo(() => todasPruebas && todasPruebas.filter(p => String(p.estrategia_id) === String(estrategia?.id ?? estIdP1)), [todasPruebas, estrategia, estIdP1])
  useEffect(() => { setResPrueba(inicial?.resultadoPrueba || null) }, [estIdP1])
  const estado = useMemo(() => estadoPrueba(pruebas, estrategia ? reglaDe(estrategia) : null), [pruebas, estrategia])
  useEffect(() => {
    if (inicial?.resultadoPrueba || !ctx || !estado?.fila) return
    let v = true
    leerResultado(ctx, estado.fila.id).then(r => { if (v && r) setResPrueba(r.resultado) }).catch(() => {})
    return () => { v = false }
  }, [estado?.fila?.id])

  // ── Los planes guardados y las pestañas ──
  const aplica = (e) => { setA(e.a); setEstId(e.estId); setCualVersion(e.version); setOtroForzado(false); setValoresAbiertos(inicial?.valoresAbiertos ?? null); setPrimeros(null) }
  // Leídos los planes y las pestañas guardadas (null: esta persona no tiene fila todavía), qué se abre al entrar.
  const entra = (xs, guardadas) => {
    const o = ordenInicial(guardadas, xs)
    ultimasIds.current = guardadas == null ? null : JSON.stringify(guardadas.map(Number))
    const e = nuevo || nuevaCon ? { nuevo: true } : eligeEntrada({ planes: xs, orden: o, estrategiaId, planId, fotoDe: fotoDelPlan })   // §140: nuevo: «+ Nuevo plan» de la portada
    setPlanes(xs)
    if (e.noExiste) setAvisoPlan(AVISO_NO_EXISTE)
    if (e.nuevo) { const b = borrador(); setNuevas([{ clave: 'n1', nombre: 'Plan nuevo', base: base(b) }]); setOrden([...o, 'n1']); aplica(b); setActual('n1'); if (nuevo) setEligeTipo('n1'); return }   // §284: solo «+ Nuevo plan» pregunta («Usar en un plan» ya trae su estrategia)
    const r = e.clave && xs.find(p => claveDe(p.id) === e.clave)
    setOrden(r ? conPestana(o, e.clave) : o)
    if (r) { const d = deFila(r), cp = anadirParte && estrategiaId != null && String(r.id) === String(planId) ? conPieza(d, estrategiaId) : null; aplica(cp || d); setActual(e.clave) }   // §285 (§335: pieza nueva)
  }
  useEffect(() => {
    if (inicial?.planes) return
    if (!ctx) { entra([], null); return }
    Promise.all([listarPlanes(ctx), leerPestanas(ctx).catch(() => null)])
      .then(([xs, g]) => { if (vivo.current) entra(xs, g) })
      .catch(e => { if (vivo.current) { setFalloPlanes(e.message); entra([], null) } })
  }, [ctx])
  // Las pestañas abiertas y su orden se guardan en la base en cuanto cambian (solo las de planes guardados).
  const idsAbiertos = orden && !inicial?.planes ? JSON.stringify(idsDe(orden)) : null
  useEffect(() => {
    if (idsAbiertos == null || !ctx || idsAbiertos === ultimasIds.current) return
    ultimasIds.current = idsAbiertos
    // §290: reintenta sola; el aviso solo si fallan los 3 intentos de las pestañas de AHORA (una respuesta tardía de otras anteriores no cuenta), y dice el motivo.
    const ids = idsAbiertos, deAhora = () => vivo.current && ultimasIds.current === ids
    guardarPestanasConReintento(ctx, JSON.parse(ids), { seguir: deAhora }).then(() => { if (deAhora()) setFalloPestanas(false) }).catch((e) => { if (deAhora()) setFalloPestanas(e?.message || 'sin respuesta') })
  }, [idsAbiertos])
  // ¿Ha cambiado la estrategia del plan guardado abierto desde que se guardó?
  useEffect(() => {
    if (inicial?.cambio) return
    setCambio(null)
    if (!fila) return
    let v = true
    comparaEstrategia(fila.plan, estrategias).then(c => { if (v) setCambio(c) }).catch(() => {})
    return () => { v = false }
  }, [fila?.id, fila?.updated_at, estrategias])
  // §335: «Usar la versión guardada / actual»: cada pieza con estrategia, con su foto guardada o sin foto (la estrategia de ahora).
  const ponVersion = (v) => {
    const g = fila ? (deFila(fila).a.cartera?.piezas || []) : []
    setA(x => ({ ...x, cartera: { ...x.cartera, piezas: (x.cartera?.piezas || []).map(p => p.tipo !== 'estrategia' ? p : v === 'actual' ? { ...p, foto: null }
      : { ...p, foto: g.find(q => q.id === p.id && String(q.estId) === String(p.estId))?.foto || p.foto }) } }))
    setCualVersion(v)
  }
  const limpiaDialogos = () => { setVentana(null); setBorrando(null); setFalloGuardar(null); setNombreNuevo('') }
  const nuevaActual = nuevas.find(x => x.clave === actual) || null
  // §335: lo guardado, abierto como cartera (abrir un plan de formato 1 convertido no es un cambio; §318: ni sus reglas de antes).
  const planFila = useMemo(() => { try { return fila ? planDeCartera(deFila(fila).a, null, estrategiaDe) : null } catch (_) { return null } }, [fila, estrategiaDe])
  const hayCambios = !!fila && !!planFila && jsonCanonico(paraHuellaPlan(planG)) !== jsonCanonico(paraHuellaPlan(planFila))
  const sinGuardar = hayCambios || conCambios(nuevaActual, { a, estId })
  const pestanas = (orden || []).map(c => {
    const id = idDe(c)
    if (id != null) { const r = (planes || []).find(p => Number(p.id) === id); return r ? { clave: c, nombre: r.nombre, guardado: true, sucia: c === actual && sinGuardar } : null }
    const n = nuevas.find(x => x.clave === c)
    return n ? { clave: c, nombre: n.nombre, guardado: false, sucia: c === actual ? sinGuardar : conCambios(n, edic.current[c]) } : null
  }).filter(Boolean)
  const nombreDe = (c) => pestanas.find(p => p.clave === c)?.nombre || ''
  // Abre otra pestaña. lista: los planes, si acaban de cambiar. Un plan nuevo espera en edic con lo que tiene.
  const abre = (clave, lista = planes) => {
    if (actual?.startsWith('n') && actual !== clave) edic.current[actual] = { a, estId, version: cualVersion }
    const r = (lista || []).find(p => claveDe(p.id) === clave), e = r ? deFila(r) : edic.current[clave]
    if (!e) return
    aplica(e); setActual(clave); limpiaDialogos(); setComparando(false)
  }
  // Un plan nuevo, con los ajustes de ahora (o sin ninguno abierto, los de siempre): «Plan nuevo», «Plan nuevo 2»… (el primer número libre). junto: la pestaña a cuyo lado se abre.
  const creaNuevo = (desde = null, junto = null) => {
    // §340 (Sergi): «Crear nuevo plan» empieza VACÍO (antes copiaba la cartera del plan abierto), como «+ Nuevo plan» de la portada.
    const clave = `n${++cuentaNuevas.current}`, e = desde || { a: { ...AJUSTES_PLAN, cartera: carteraVacia() }, estId: '', version: 'actual' }
    if (actual?.startsWith('n')) edic.current[actual] = { a, estId, version: cualVersion }
    edic.current[clave] = e
    setNuevas(xs => [...xs, { clave, nombre: nombreNueva(xs), base: base(e) }])
    setOrden(o => junto ? trasDe(o || [], junto, clave) : [...(o || []), clave])
    aplica(e); setActual(clave); limpiaDialogos(); setComparando(false)
  }
  // × : solo la quita de la vista (un plan nuevo se pierde). Sin pestañas, «Ningún plan abierto».
  const cierra = (clave) => {
    const o = orden || []
    if (!o.includes(clave)) return
    const v = clave === actual ? vecina(o, clave) : null
    if (clave === actual) { if (v) abre(v); else { setActual(null); limpiaDialogos() } }
    delete edic.current[clave]
    setOrden(sinPestana(o, clave))
    if (idDe(clave) == null) setNuevas(xs => xs.filter(x => x.clave !== clave))
  }
  // Lo que se hace cuando ya no hay cambios por medio.
  const ejecuta = (d) => {
    if (d.tipo === 'abrir') abre(d.clave)
    else if (d.tipo === 'anadir') { const c = claveDe(d.id); setOrden(o => conPestana(o || [], c)); abre(c) }
    else if (d.tipo === 'crear') creaNuevo()
    else if (d.tipo === 'cerrar') cierra(d.clave)
    else if (d.tipo === 'duplicar') duplica(d.clave)
    else if (d.tipo === 'paso1') onPaso1?.(d.est || estrategiaActual)   // §335: la de la pieza pulsada
    else if (d.tipo === 'volver') onVolver?.(d.donde)
    else if (d.tipo === 'fuera') d.seguir?.()
  }
  useEffect(() => { if (tras) { setTras(null); ejecuta(tras) } }, [tras])
  // Con cambios sin guardar, antes pregunta.
  const pide = (d) => { if (sinGuardar) { limpiaDialogos(); setPregunta(d) } else ejecuta(d) }
  const puedeGuardar = !!ctx && !!plan && !errores.length && !guardando
  // Guarda la abierta. Devuelve true si ha ido bien. Un plan nuevo con el nombre de la ventana.
  const guardaAbierta = async () => {
    if (!puedeGuardar) return false
    setGuardando(true); setFalloGuardar(null)
    try {
      if (fila) {
        const r = await cambiarPlan(ctx, fila.id, { nombre: fila.nombre, plan })
        setPlanes(xs => xs.map(x => x.id === r.id ? r : x)); setCualVersion('guardada')
      } else {
        const r = await crearPlan(ctx, { nombre: nombreLimpio(nombreNuevo), plan }), g = claveDe(r.id)
        delete edic.current[actual]
        setNuevas(xs => xs.filter(x => x.clave !== actual)); setPlanes(xs => [...(xs || []), r]); setOrden(o => cambiaClave(o || [], actual, g)); setActual(g); setCualVersion('guardada')
      }
      setGuardando(false)
      return true
    } catch (e) { setFalloGuardar(e.message); setGuardando(false); return false }
  }
  // Vuelve a lo guardado (un plan nuevo, a como se creó).
  const descartaCambios = () => {
    setFalloGuardar(null)
    if (fila) aplica(deFila(fila))
    else if (nuevaActual) { const [x, y] = JSON.parse(nuevaActual.base); aplica({ a: x, estId: y, version: 'actual' }) }
  }
  // La ventana de los cambios sin guardar. «Salir sin guardar» de un plan nuevo lo cierra: no tiene adónde volver.
  const responde = async (que) => {
    const d = pregunta
    if (que === 'cancelar') { setPregunta(null); setFalloGuardar(null); return }
    const r = await respondeSalida(que, { guardar: guardaAbierta, descartar: () => { if (fila) descartaCambios(); else cierra(actual) }, seguir: () => setTras({ ...d }) })
    if (r === 'fallo') setPregunta({ ...d, fallo: true }); else { setPregunta(null); setNombreNuevo('') }
  }
  // La página pregunta antes de salir del Builder; y el navegador, antes de cerrar o recargar.
  useEffect(() => { if (salida) salida.current = (seguir) => { if (!sinGuardar) return false; limpiaDialogos(); setPregunta({ tipo: 'fuera', seguir }); return true } })
  useEffect(() => () => { if (salida) salida.current = null }, [])
  useEffect(() => {
    if (!sinGuardar) return
    const avisa = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisa)
    return () => window.removeEventListener('beforeunload', avisa)
  }, [sinGuardar])
  // Duplicar: un plan nuevo, otro nuevo a su lado; uno guardado, pide el nombre y lo guarda como plan nuevo (el abierto, con sus cambios).
  const duplica = (clave) => {
    if (idDe(clave) == null) { const e = clave === actual ? { a, estId } : edic.current[clave]; if (e) creaNuevo({ a: { ...e.a }, estId: e.estId, version: 'actual' }, clave); return }
    limpiaDialogos(); setNombreNuevo(`${nombreDe(clave)} (copia)`); setVentana({ duplica: clave })
  }
  // §316: cambiar el nombre. Un plan guardado se renombra en la base al momento, SIN guardar los cambios que tenga sin guardar (el nombre no
  // cuenta en la huella: siguen pendientes igual). Uno nuevo, sin guardar, solo cambia el nombre de su pestaña.
  const pideRenombrar = (clave) => { limpiaDialogos(); setNombreNuevo(nombreDe(clave)); setVentana({ renombra: clave }) }
  const renombra = async (clave) => {
    const n = nombreLimpio(nombreNuevo), id = idDe(clave)
    if (id == null) { setNuevas(xs => xs.map(x => x.clave === clave ? { ...x, nombre: n } : x)); limpiaDialogos(); return }
    const f0 = (planes || []).find(p => String(p.id) === String(id)); if (!f0 || !ctx) return
    if (n === f0.nombre) { limpiaDialogos(); return }
    setGuardando(true); setFalloGuardar(null)
    try { const r = await cambiarPlan(ctx, f0.id, { nombre: n, plan: f0.plan }); setPlanes(xs => xs.map(x => x.id === r.id ? r : x)); setGuardando(false); limpiaDialogos() }
    catch (e) { setFalloGuardar(e.message); setGuardando(false) }
  }
  const pideDuplicar = (clave) => { if (clave === actual) duplica(clave); else pide({ tipo: 'duplicar', clave }) }
  // §173: «Guardar como plan» de una copia de la comparación: pide el nombre y la guarda como plan nuevo (su pestaña, detrás de la abierta).
  // Se sigue comparando: en su sitio queda el plan guardado. El plan abierto no cambia (ni sus cambios sin guardar).
  const pideGuardarCopia = (id) => { const c = copiasComp.find(x => mismoId(x.id, id)); if (!c) return; limpiaDialogos(); setNombreNuevo(nombreParaGuardar(c, nombreDe(actual))); setVentana({ copia: c.id }) }
  const guardaVentana = async () => {
    if (!ventana || !nombreLimpio(nombreNuevo) || guardando) return
    if (ventana.renombra) { await renombra(ventana.renombra); return }   // §316
    if (ventana === 'nuevo') { if (await guardaAbierta()) limpiaDialogos(); return }
    if (ventana.copia) {
      const c = copiasComp.find(x => mismoId(x.id, ventana.copia))
      if (!ctx || !c) return
      setGuardando(true); setFalloGuardar(null)
      try {
        const r = await crearPlan(ctx, { nombre: nombreLimpio(nombreNuevo), plan: c.plan }), g = claveDe(r.id)
        setPlanes(ps => [...(ps || []), r]); setOrden(o => trasDe(o || [], actual, g)); setComp(x => trasGuardarCopia(x, c.id, r.id)); limpiaDialogos()
      } catch (e) { setFalloGuardar(e.message) }
      setGuardando(false); return
    }
    const src = ventana.duplica, r0 = (planes || []).find(p => claveDe(p.id) === src)
    if (!ctx || !r0 || (src === actual && (!plan || errores.length))) return
    setGuardando(true); setFalloGuardar(null)
    try {
      const r = await crearPlan(ctx, { nombre: nombreLimpio(nombreNuevo), plan: src === actual ? plan : r0.plan }), g = claveDe(r.id), lista = [...planes, r]
      setPlanes(lista); setOrden(o => trasDe(o || [], src, g)); abre(g, lista)
    } catch (e) { setFalloGuardar(e.message) }
    setGuardando(false)
  }
  const borra = async () => {
    const clave = borrando, o = orden || []
    if (!clave || !ctx || guardando) return
    setGuardando(true); setFalloGuardar(null)
    try {
      await borrarPlan(ctx, idDe(clave))
      const quedan = (planes || []).filter(x => claveDe(x.id) !== clave), v = vecina(o, clave)
      setPlanes(quedan); setOrden(sinPestana(o, clave))
      if (clave === actual) { if (v) abre(v, quedan); else setActual(null) }
      limpiaDialogos()
    } catch (e) { setFalloGuardar(e.message) }
    setGuardando(false)
  }
  const pulsaCerrar = (clave) => { if (clave === actual && sinGuardar) pide({ tipo: 'cerrar', clave }); else cierra(clave) }

  const valoresLista = useMemo(() => simbolos.map(s => typeof s === 'string' ? { simbolo: s, nombre: '' } : s), [simbolos])
  const cifras = useMemo(() => { try { return calc.resultado ? cifrasPlan(calc.resultado.respuesta, calc.resultado.plan) : null } catch (_) { return null } }, [calc.resultado])
  const ajustesDelResultado = calc.resultado?.plan?.piezas?.[0] || null
  // §156: lo de la pestaña «Detalle», del mismo resultado (null si la respuesta no trae el libro).
  const detalle = useMemo(() => { try { return calc.resultado ? detallePlan(calc.resultado.respuesta, calc.resultado.plan) : null } catch (_) { return null } }, [calc.resultado])
  // §97: el resultado que se enseña es de OTROS ajustes (aún no ha llegado el cálculo de los de ahora; p. ej., tras «Descartar cambios»):
  // sus cifras se ven atenuadas hasta que llega el nuevo, para no confundirlas con las buenas.
  const claveDelResultado = useMemo(() => calc.resultado ? (calc.resultado.clave || JSON.stringify(calc.resultado.plan)) : null, [calc.resultado])
  const cifrasViejas = !!clave && !!claveDelResultado && clave !== claveDelResultado
  // Lo que se enseña en «+ Añadir plan»: el final de los planes guardados ya calculados.
  useEffect(() => { if (fila && cifras && !hayCambios && clave === (calc.resultado?.clave || JSON.stringify(calc.resultado?.plan))) setFinales(x => ({ ...x, [fila.id]: cifras.seis.final })) }, [cifras, fila?.id, hayCambios])
  const texto = () => textoParaClaudePlan({ ajustes: a1, estrategia, plan: planMotor, cifras: enLista || multi ? null : cifras, estado, resultadoPrueba: resPrueba, version, nombre: fila?.nombre || null })

  // ── §128: «Comparar planes» (los planes GUARDADOS, tal como están guardados; mismo motor y misma respuesta que su pestaña) ──
  const compLeido = useRef(false), enCurso = useRef(new Map())   // §335: { clave en cálculo: los ids que la esperan }
  // §169: las copias sin guardar del plan abierto (sus ajustes de AHORA con otra estrategia) van detrás de los planes guardados.
  //   §170: conAhora: delante, el plan tal como está (si tiene cambios sin guardar o es nuevo), la base de «Comparar con otras estrategias».
  // §335: una copia = la cartera de ahora con OTRA estrategia en su primera pieza con estrategia.
  const copiasCartera = (ids) => !p1 ? [] : (ids || []).map(id => tarjetas.find(s => mismoId(s.id, id))).filter(Boolean)
    .map(est => ({ id: idCopia(est.id), nombre: `${nombreDe(actual) || 'Plan'} · con ${est.name}`, copia: true,
      plan: planDeCartera({ ...a, cartera: { ...c, piezas: c.piezas.map(p => p.id === p1.id ? { ...p, estId: String(est.id), foto: null } : p) } }, null, estrategiaDe) }))
  const copiasComp = useMemo(() => comparando && actual ? [...(comp.conAhora ? [copiaDeAhora(plan, nombreDe(actual))].filter(Boolean) : []), ...copiasCartera(comp.copias)] : [], [comparando, actual, a, plan, comp.copias, comp.conAhora, tarjetas, pestanas])
  // §170: al salir de la comparación, las copias se olvidan (la próxima vez, «Comparar planes» enseña solo los guardados).
  useEffect(() => { if (!comparando) setComp(c => c.copias.length || c.conAhora ? { ...c, copias: [], conAhora: false, vista: null, elegidos: c.elegidos && paraRecordar(c.elegidos) } : c) }, [comparando])
  const comparaEstrategias = (ids) => { setComp(c => ({ ...c, ...eleccionCopias({ idGuardado: fila?.id ?? null, hayCambios, ids }) })); setComparando(true) }
  const todosComp = useMemo(() => [...(planes || []), ...copiasComp], [planes, copiasComp])
  const idsTodosComp = todosComp.map(p => String(p.id)).join()
  // Al entrar: lo recordado en este navegador (una vez) y, de los elegidos, los que siguen existiendo.
  useEffect(() => {
    if (!comparando || !planes) return
    let g = null
    if (!compLeido.current) { compLeido.current = true; if (!inicial?.compararElegidos) try { g = JSON.parse(window.localStorage.getItem(CLAVE_COMPARAR)) } catch (_) {} }
    setComp(c => ({ ...c, ...(g && Array.isArray(g.refs) ? { refs: g.refs.filter(id => REFS_COMPARAR.some(r => r.id === id)) } : {}), ...(g && typeof g.log === 'boolean' ? { log: g.log } : {}), ...(g && typeof g.plegado === 'boolean' ? { plegado: g.plegado } : {}),
      elegidos: elegidosIniciales(todosComp, c.elegidos || g?.elegidos, idsDe(orden || [])) }))
  }, [comparando, planes, idsTodosComp])
  useEffect(() => { if (!comp.elegidos || inicial?.compararElegidos) return; try { window.localStorage.setItem(CLAVE_COMPARAR, JSON.stringify({ elegidos: paraRecordar(comp.elegidos), refs: comp.refs, log: comp.log, plegado: comp.plegado })) } catch (_) {} }, [comp.elegidos, comp.refs, comp.log, comp.plegado])
  // Lo que se pide de cada plan: el plan guardado; con una lista, como su pestaña (planListaCalculable y la petición de «La cartera por
  // dentro», que solo sabe calcular con la estrategia de AHORA: si su regla ha cambiado, se dice por qué no se calcula).
  // §335: cada plan, abierto como cartera (como en su pestaña): lo mismo que pide su pantalla. Una estrategia con lista solo se calcula
  // con la de AHORA (si su regla ha cambiado, se dice por qué no).
  const peticionComparar = (f) => {
    const r = ajustesDeCartera(f.plan)
    if (!r.a) return { motivo: r.avisos[0] || 'Este plan no se puede calcular.' }
    const pc = peticionesCartera({ a: r.a, estrategiaDe, wlData: datosLista?.wlData || {}, universoDatos })
    if (pc.motivo) return { motivo: pc.motivo }
    const e = validaPlan(pc.plan); if (e.length) return { motivo: e.join(' ') }
    const cu = { plan: pc.plan, ...(pc.cuerpoLista ? { cuerpoLista: pc.cuerpoLista } : {}), ...(pc.cuerposLista ? { cuerposLista: pc.cuerposLista } : {}) }
    return { clave: JSON.stringify(cu), ...cu }
  }
  const filasComp = useMemo(() => comparando && comp.elegidos && planes ? comp.elegidos.map(id => todosComp.find(p => mismoId(p.id, id))).filter(Boolean) : [], [comparando, comp.elegidos, planes, todosComp])
  // Con el Nasdaq-100, su universo se lee de la base, como en la pestaña (una vez por universo).
  const universosComp = [...new Set(filasComp.map(f => piezaDe(f.plan)).filter(x => x?.donde === 'lista' && nDeUniverso(x.lista?.universo || 'manual')).map(x => x.lista.universo))].filter(u => !universoDatos[u]).join()
  useEffect(() => {
    if (!universosComp || !ctx) return
    universosComp.split(',').forEach(u => cargaUniversoMc(nDeUniverso(u), { url: ctx.url, headers: ctx.headers, fetch: ctx.fetch, regla: reglaDeUniverso(u) })
      .then(d => { if (vivo.current) setVistaLista(x => ({ ...x, universoDatos: { ...x.universoDatos, [u]: d } })) })
      .catch(e => { if (vivo.current) setVistaLista(x => ({ ...x, universoDatos: { ...x.universoDatos, [u]: { error: e.message || 'No se pudo leer el universo.' } } })) }))
  }, [universosComp, ctx])
  // §275: con una vista del screener, su lista de cada lunes (la misma carga que en la pestaña).
  const vistasComp = [...new Set(filasComp.map(f => piezaDe(f.plan)).filter(x => x?.donde === 'lista' && esUniversoVista(x.lista?.universo)).map(x => x.lista.universo))].filter(u => !universoDatos[u]).join(',')
  useEffect(() => { if (vistasComp) vistasComp.split(',').forEach(cargaVista) }, [vistasComp, vistasScr])
  const peticionesComp = useMemo(() => filasComp.map(f => ({ id: f.id, ...peticionComparar(f) })), [filasComp, estrategias, universoDatos, datosLista?.wlData])
  const clavesComp = JSON.stringify(peticionesComp.map(p => [p.id, p.clave || p.motivo]))
  // Cada plan, a la vez; lo ya calculado (aquí o en su pestaña con la misma petición) no se repite.
  useEffect(() => {
    peticionesComp.forEach(p => {
      if (p.motivo) { setResComp(r => ({ ...r, [p.id]: { estado: 'motivo', texto: p.motivo } })); return }
      const ya = hechos.current.get(p.clave)
      if (ya) { setResComp(r => r[p.id]?.estado === 'ok' && r[p.id].clave === p.clave ? r : { ...r, [p.id]: { estado: 'ok', clave: p.clave, respuesta: ya.respuesta, plan: ya.plan } }); return }
      // §335: dos filas con la MISMA petición (p. ej., una copia con la misma estrategia que el plan) esperan el mismo cálculo: al acabar, las dos.
      setResComp(r => ({ ...r, [p.id]: { estado: 'calculando', clave: p.clave } }))
      if (enCurso.current.has(p.clave)) { enCurso.current.get(p.clave).add(p.id); return }
      const ids = new Set([p.id]); enCurso.current.set(p.clave, ids)
      const pon = (x) => { if (vivo.current) setResComp(r => ({ ...r, ...Object.fromEntries([...ids].map(id => [id, x])) })) }
      Promise.resolve(p.cuerposLista ? pideApi.current(p.plan, null, p.cuerposLista) : p.cuerpoLista ? pideApi.current(p.plan, p.cuerpoLista) : pideApi.current(p.plan)).then(respuesta => {   // §190: varios bloques con listas
        hechos.current.set(p.clave, { respuesta, plan: comoMotor(p.plan), clave: p.clave }); if (hechos.current.size > 20) hechos.current.delete(hechos.current.keys().next().value)   // §335
        pon({ estado: 'ok', clave: p.clave, respuesta, plan: p.plan })
      }).catch(e => pon({ estado: 'error', clave: p.clave, texto: e.message || 'error' }))
        .finally(() => enCurso.current.delete(p.clave))
    })
  }, [clavesComp])
  // La línea de la prueba del paso 2 de la estrategia de cada plan (la de su foto), como arriba en su pestaña.
  const pruebaComp = (id) => {
    const f = todosComp.find(p => mismoId(p.id, id)), foto = f && fotoDelPlan(f.plan)
    if (!foto || !todasPruebas) return null
    const e = estadoPrueba(todasPruebas.filter(p => String(p.estrategia_id) === String(foto.id)), reglaDe(foto))
    return e ? { texto: textoAvisoPrueba(e), clave: e.clave } : null
  }
  const hayComparar = (planes || []).length >= 2

  // ── Avisos (una línea; el detalle, tras «?») ──
  // §128: «Comparar planes», activo con al menos dos planes guardados.
  const botonComparar = <button data-boton="comparar" disabled={!hayComparar} title={hayComparar ? 'Ver tus planes guardados uno al lado del otro' : TEXTO_SIN_PLANES} onClick={() => setComparando(true)}
    style={{ ...S.boton, padding: '6px 12px', fontSize: 13, ...(hayComparar ? {} : { color: B.apagado, cursor: 'not-allowed' }) }}>Comparar planes</button>
  // §54: una línea bajo las pestañas: los avisos (en el móvil, uno debajo del otro: .bp-avisos), «Calculando…» y, a la derecha, guardar.
  // §174: en la misma línea, «La estrategia, tal como la usa este plan» (uso); «Comparar…» sube a la fila de las pestañas de planes.
  const avisosDe = (uso) => actual ? (
    <div data-avisos className="bp-avisos" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px', alignItems: 'center', marginBottom: 10 }}>
      {enlaceTesis?.('plan', fila?.id)}
      {nuevaActual && <div data-aviso="sin-guardar" style={{ color: AMARILLO }}>Sin guardar: se perderá al recargar</div>}
      {calc.calculando && <div data-calculando style={{ color: AMARILLO }}>Calculando…</div>}
      {uso}
      <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {sinGuardar && <button data-boton="descartar" style={{ ...S.boton, padding: '6px 12px' }} disabled={guardando} onClick={descartaCambios}>Descartar cambios</button>}
        {hayCambios && <button data-boton="guardar-cambios" style={{ ...(puedeGuardar ? S.botonVerde : S.botonDesactivado), padding: '6px 12px' }} disabled={!puedeGuardar} title={`Guardado por última vez el ${fechaCorta(fila.updated_at)}`} onClick={guardaAbierta}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>}
        {nuevaActual && <button data-boton="guardar" style={{ ...(puedeGuardar ? S.botonVerde : S.botonDesactivado), padding: '6px 12px' }} disabled={!puedeGuardar} title={!ctx ? 'Sin conexión con la base de datos: no se pueden guardar planes' : undefined} onClick={() => { limpiaDialogos(); setVentana('nuevo') }}>Guardar este plan</button>}
      </span>
    </div>
  ) : null
  const errorCalculo = (!!errores.length || calc.error) && (
    <div data-estado-calculo style={{ marginBottom: 10 }}>
      {!!errores.length && <div data-errores-plan style={{ color: ROJO }}>✕ {errores.map(t => enBloques(t, plan)).join(' ')}</div>}
      {calc.error && !errores.length && <div data-error-plan style={{ color: ROJO }}>✕ No se pudo calcular: {calc.error}</div>}
    </div>
  )

  // ── La fila de pestañas (components/BuilderPestanas.js) ──
  const pestanasPlanes = (
    <div data-planes style={{ marginBottom: 10 }}>
      {/* §174: «Comparar con otras estrategias ▾» y «Comparar planes», a la derecha de las pestañas (antes, en la línea de los avisos). */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <BuilderPestanas pestanas={pestanas} actual={actual} planes={planes || []} abiertas={orden || []} finales={finales} ancho={inicial?.anchoPestanas ?? null} menuInicial={inicial?.menu ?? null} buscaInicial={inicial?.buscaMenu ?? ''}
            onAbrir={c => pide({ tipo: 'abrir', clave: c })} onRenombrar={pideRenombrar} onDuplicar={pideDuplicar} onBorrar={c => { limpiaDialogos(); setBorrando(c) }} onCerrar={pulsaCerrar} onCrear={() => pide({ tipo: 'crear' })}
            onAnadir={id => { if (claveDe(id) !== actual) pide({ tipo: 'anadir', id }) }}/>
        </div>
        {actual && <span data-comparar-arriba style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flex: 'none', marginLeft: 'auto' }}>
          {estrategia && <MenuCompararEstrategias estrategias={tarjetas} actualId={estrategia.id} inicial={inicial?.menuCopias || null} onComparar={comparaEstrategias}/>}
          {botonComparar}
        </span>}
      </div>
      {orden == null && <div style={{ ...S.apagado, marginTop: 6 }}>Leyendo tus planes…</div>}
      {avisoPlan && <div data-aviso="plan-no-existe" style={{ color: AMARILLO, marginTop: 6 }}>⚠ {avisoPlan}</div>}
      {falloPestanas && <div data-fallo-pestanas style={{ color: AMARILLO, marginTop: 6 }}>⚠ No se han podido guardar tus pestañas: al recargar puede salir otro orden. <span style={{ opacity: 0.75 }}>({String(falloPestanas)})</span></div>}
      {falloPlanes && <div data-fallo-planes style={{ color: ROJO, marginTop: 6 }}>✕ {falloPlanes}</div>}
      {falloGuardar && !pregunta && !ventana && !borrando && <div data-fallo-guardar style={{ color: ROJO, marginTop: 6 }}>✕ {falloGuardar}</div>}
      {fila && cambio?.cambiada && fotoG && String(fotoG.id) === estIdP1 && (
        <div data-aviso="cambiada" style={{ color: AMARILLO, marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>⚠ {AVISO_CAMBIADA}<Ayuda texto={AYUDA_CAMBIADA} etiqueta={AVISO_CAMBIADA}/></span>
          <Segmentos etiquetaGrupo="Qué versión de la estrategia" valor={usaGuardada ? 'guardada' : 'actual'} onCambia={ponVersion} opciones={[['guardada', 'Usar la versión guardada'], ['actual', 'Usar la versión actual']]}/>
        </div>
      )}
      {fila && cambio?.borrada && !sin1 && <div data-aviso="borrada" style={{ color: AMARILLO, marginTop: 8 }}>⚠ {AVISO_BORRADA}</div>}
    </div>
  )

  // ── Columna izquierda ──
  // §335: la CARTERA ÚNICA: el editor (components/CarteraPlan.js) en lugar de las partes. Lo que antes colgaba del bloque 1 (la línea «La
  // estrategia, tal como la usa este plan») es de la primera pieza con estrategia, y solo con una (con varias, cada una dice lo suyo en su fila).
  const velasEst = velasDeEstrategia(estrategia), velasPlan = p1 ? velasDelPlan(p1, estrategia) : 'diarias'
  const dondeUso = p1 ? `en ${dondePieza(p1, nombreVistaDe)}` : ''
  const uso = estrategia && actual && soloUnaEst ? (
    <div data-uso-estrategia title="En azul, lo que este plan cambia respecto a la estrategia guardada (la estrategia no se toca)" style={{ ...S.secundario, fontSize: 13 }}>
      La estrategia, tal como la usa este plan:{' '}
      {usoDeLaEstrategia({ nombre: estrategia.name, velasEst, velasPlan, donde: dondeUso, propios: filtrosPropios(estrategia), respeta: respetaPropios(p1.filtros), nPlan: (p1.filtros?.filas || []).length })
        .map((p, k) => <span key={k}>{k ? ' · ' : ''}<span data-cambia={p.azul ? 'si' : undefined} style={{ color: p.azul ? AZUL : B.texto, fontWeight: k ? 400 : 600 }}>{p.t}</span></span>)}
    </div>
  ) : null
  // §144: el selector es el del Backtesting (los valores de la Watchlist); además, los marcados que no estén en ella y, al buscar, los
  // de los precios guardados (lo que antes ofrecía el buscador de «Acción»).
  const watchlistDe = (Lx) => {
    const wl = datosLista?.watchlist || [], hay = new Set(wl.map(w => w.symbol)), mas = [], q = sinTildes(vistaLista.busca || '')
    const pon = (simbolo, nombre) => { if (simbolo && !hay.has(simbolo)) { hay.add(simbolo); mas.push({ symbol: simbolo, name: nombre || simbolo, list_ids: [] }) } }
    for (const sb of Lx.simbolos || []) pon(sb, valoresLista.find(v => v.simbolo === sb)?.nombre)
    if (q) for (const v of valoresLista) if (sinTildes(v.simbolo).includes(q) || sinTildes(v.nombre || '').includes(q)) pon(v.simbolo, v.nombre)
    return mas.length ? [...wl, ...mas] : wl
  }
  const bloques = (
    <div data-tarjeta="bloques" style={{ ...S.tarjeta, marginTop: 16, overflow: 'visible' }}>
      <div style={{ ...S.cabeceraTarjeta, borderRadius: `${B.radioTarjeta}px ${B.radioTarjeta}px 0 0`, display: 'flex', alignItems: 'center', gap: 2 }}>Cartera<Ayuda texto={AYUDA_PLAN.cartera} etiqueta="Cartera"/><span data-subtitulo style={{ ...S.apagado, fontWeight: 400, marginLeft: 8 }}>en qué se invierte</span></div>
      <div style={S.cuerpo}>
        <CarteraPlan c={c} onCambia={nc => setA(x => ({ ...x, cartera: nc }))} capital={a.capital} conAportaciones={Number(a.aportacion) > 0} estrategias={tarjetas} estadosLista={estadosLista}
          valores={valoresLista} datosLista={datosLista} vistaLista={vistaLista} ponVista={ponVista} watchlistDe={watchlistDe} nombreVista={nombreVistaDe} estrategiaDe={estrategiaDe}
          Segmentos={Segmentos} CampoNumero={CampoNumero} Etiqueta={Etiqueta} vistas={vistasScr || []} periodo={fechasDe(a)} asiSeLee={false} inicial={inicial?.cartera || null}
          onAbrirEstrategia={p => pide({ tipo: 'paso1', est: estrategiaDe(p.estId) })}
          pieEstrategias={deCodigo > 0 ? <div data-codigo={deCodigo} style={{ ...S.apagado, fontSize: 12, borderTop: `1px solid ${B.borde}`, paddingTop: 6 }}>{textoCodigo(deCodigo)}</div> : null}/>
      </div>
    </div>
  )
  const fs = fechasDe(a)
  const dinero = (
    <div data-tarjeta="tu-dinero" data-abierta={dineroAbierto ? 'si' : 'no'} style={{ ...S.tarjeta, overflow: 'visible' }}>
      <button type="button" data-pliega-dinero aria-expanded={dineroAbierto} onClick={() => setDineroAb(x => ({ ...x, [actual]: !dineroAbierto }))} title={dineroAbierto ? 'Plegar «Tu dinero» en una línea' : 'Abrir «Tu dinero» para cambiarlo'}
        style={{ ...S.cabeceraTarjeta, borderRadius: dineroAbierto ? `${B.radioTarjeta}px ${B.radioTarjeta}px 0 0` : B.radioTarjeta, display: 'flex', alignItems: 'baseline', gap: 8, width: '100%', boxSizing: 'border-box', cursor: 'pointer', textAlign: 'left', fontFamily: B.letra, ...(dineroAbierto ? {} : { borderBottom: 'none' }) }}>
        Tu dinero<span data-subtitulo style={{ ...S.apagado, fontWeight: 400 }}>cuánto, cuándo y costes</span><span aria-hidden="true" style={{ marginLeft: 'auto', color: B.secundario, fontWeight: 400 }}>{dineroAbierto ? '▾' : '▸'}</span></button>
      {!dineroAbierto && <button type="button" data-resumen-dinero onClick={() => setDineroAb(x => ({ ...x, [actual]: true }))} title="Pulsa para cambiarlo" style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer', padding: '8px 14px 11px', fontFamily: B.letra, fontSize: 13, color: B.texto, lineHeight: 1.5 }}>{resumenDinero(a, (ests.length > 0) && !eligiendo)}</button>}
      {dineroAbierto && <div style={{ ...S.cuerpo, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <Etiqueta texto="Periodo" ayuda={AYUDA_PLAN.periodo}/>
          <Segmentos etiquetaGrupo="Periodo" valor={a.periodo} onCambia={v => setA(x => ({ ...x, ...(v === 'otras' ? fechasDe(x) : {}), periodo: v }))} opciones={PERIODOS_PLAN.map(p => [p.id, p.nombre])}/>
          {a.periodo === 'otras' && <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="date" aria-label="Desde" value={fs.desde} onChange={e => cambia('desde', e.target.value)} style={campo}/> <span style={S.secundario}>a</span>
            <input type="date" aria-label="Hasta" value={fs.hasta} onChange={e => cambia('hasta', e.target.value)} style={campo}/>
          </div>}
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div><Etiqueta texto="Dinero inicial" ayuda={AYUDA_PLAN.capital}/><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CampoNumero enEuros etiqueta="Dinero inicial" valor={a.capital} onCambia={v => cambia('capital', v)} ancho={120}/> €</span></div>
          <div><Etiqueta texto="Aportación mensual" ayuda={AYUDA_PLAN.aportacion}/><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CampoNumero enEuros etiqueta="Aportación mensual" valor={a.aportacion} onCambia={v => cambia('aportacion', v)} ancho={100}/> €</span></div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Segmentos etiquetaGrupo="Cómo es la aportación" valor={a.sube ? 'sube' : 'fija'} onCambia={v => setA(x => ({ ...x, sube: v === 'sube', subePct: v === 'sube' && !(Number(x.subePct) > 0) ? SUBIDA_DEFECTO : x.subePct }))} opciones={[['fija', 'Fija'], ['sube', 'Sube cada año']]}/>
          {a.sube && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CampoNumero etiqueta="Cuánto sube cada año" valor={a.subePct} onCambia={v => cambia('subePct', v)} ancho={70} minimo={-Infinity}/> % al año</span>}
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div><Etiqueta texto="Impuestos" ayuda={AYUDA_PLAN.impuestos}/><Segmentos etiquetaGrupo="Impuestos" valor={a.impuestos} onCambia={v => cambia('impuestos', v)} opciones={[['ES-ahorro', 'España · base del ahorro'], ['ninguno', 'Sin impuestos']]}/></div>
        </div>
        <div>
          <Etiqueta texto="Comisión por orden" ayuda={AYUDA_PLAN.comision}/>
          <div role="group" aria-label="Cómo es la comisión" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 10px', alignItems: 'center' }}>
            {TIPOS_COMISION.map(([k, t]) => <span key={k} style={{ display: 'inline-flex', alignItems: 'center' }}><button type="button" data-comision={k} aria-pressed={(a.comisionTipo || 'pct') === k} onClick={() => cambia('comisionTipo', k)} style={{ ...seg((a.comisionTipo || 'pct') === k), borderRadius: 6 }}>{t}</button><Ayuda texto={AYUDA_COMISION[k]} etiqueta={`Comisión: ${t}`}/></span>)}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
            {(a.comisionTipo || 'pct') !== 'fija' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CampoNumero etiqueta="Comisión en %" valor={a.comision} onCambia={v => cambia('comision', v)} ancho={80}/> %</span>}
            {a.comisionTipo === 'pctMin' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>con mínimo de <CampoNumero enEuros etiqueta="Mínimo en euros" valor={a.comisionMin} onCambia={v => cambia('comisionMin', v)} ancho={70}/> €</span>}
            {a.comisionTipo === 'fija' && <span title="Se cobra al comprar y otra vez al vender. Si tu bróker cobra 0,37 € solo al comprar, pon 0,185 € (0,185 + 0,185 = 0,37 €)." style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CampoNumero enEuros etiqueta="Euros por orden" valor={a.comisionFija} onCambia={v => cambia('comisionFija', v)} ancho={70}/> € por orden</span>}
          </div>
        </div>
      </div>}
    </div>
  )

  // ── Columna derecha ──
  // §284: «Así se lee tu plan» (boceto, pestaña 1): una frase por parte, las aportaciones y la venta del último día. Se pliega (se recuerda).
  // §335: lo de la cartera (lineasCartera: la partida, a dónde van las aportaciones y las reglas), cuánto llega cada mes y el último día.
  const apMes = Number(a.aportacion) || 0
  const lectura = { partes: lineasCartera(c, tarjetas, { conAportaciones: apMes > 0, nombreVista: nombreVistaDe }).map((t, k) => ({ n: k + 1, texto: t })),
    resto: [...(apMes > 0 ? [`Cada mes llegan ${euros(apMes, 0)}${a.sube ? ` (y suben un ${textoCampo(a.subePct)} % cada año)` : ''}.`] : []),
      `El último día se vende todo (con su comisión${a.impuestos === 'ES-ahorro' ? ' y los impuestos pendientes' : ''}) para medirlo de forma justa.`] }
  const asiSeLee = (
    <div data-tarjeta="asi-se-lee" data-abierta={asiAbierto ? 'si' : 'no'} style={{ ...S.tarjeta, overflow: 'visible' }}>
      <div style={{ ...S.cabeceraTarjeta, borderRadius: asiAbierto ? `${B.radioTarjeta}px ${B.radioTarjeta}px 0 0` : B.radioTarjeta, display: 'flex', alignItems: 'center', gap: 2, ...(asiAbierto ? {} : { borderBottom: 'none' }) }}>
        Así se lee tu plan<Ayuda texto={AYUDA_ASI_SE_LEE} etiqueta="Así se lee tu plan"/>
        <button type="button" data-pliega-asi aria-expanded={asiAbierto} onClick={() => ponAsi(!asiAbierto)} title={asiAbierto ? 'Plegarlo' : 'Verlo'} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: B.secundario, fontFamily: B.letra, fontSize: 13 }}>{asiAbierto ? '▴ Ocultar' : '▾ Ver'}</button>
      </div>
      {asiAbierto && <div style={{ ...S.cuerpo, lineHeight: 1.55 }}>
        {lectura.partes.map(p => <div key={p.n} data-frase-parte={p.n} style={{ marginBottom: 4, color: p.n === 1 ? B.titulo : B.texto }}>{p.texto}</div>)}
        {lectura.resto.map((x, k) => <div key={k} data-frase-resto={k} style={{ ...S.secundario, marginTop: 4 }}>{x}</div>)}
      </div>}
    </div>
  )
  const s = cifras?.seis, activoRes = ajustesDelResultado?.activo || a1.activo, ociosoRes = ajustesDelResultado?.ocioso || a1.ocioso
  // §49: con el ocioso en liquidez, el plan con el ocioso en liquidez es el mismo plan: ni su fila, ni su línea, ni «El ocioso añadió», ni caídas.
  const sinOcioso = ociosoRes === 'LIQUIDEZ'
  // §204: con la regla del ocioso, la línea de debajo de «En el ocioso»: en su símbolo y esperando (en liquidez o en el otro símbolo).
  const subOcioso = (dec) => { const o = cifras?.ociosoRegla; return o && Number.isFinite(o.enDentro) ? `en ${o.dentro === 'GLD' ? 'oro' : o.dentro} ${pct(o.enDentro, dec)} · esperando${o.fuera === 'LIQUIDEZ' ? '' : ` en ${o.fuera}`} ${pct(o.esperando, dec)}` : undefined }
  // §89: el resultado de «Tu dinero» es de una lista solo si el plan calculado la tiene (al cambiar de «Una acción» a «Una lista», hasta
  // que llega el cálculo nuevo, no se enseña el de antes).
  // §187: con varios bloques, como con una lista (la parte del dinero en valores cada día, sin «Buy&Hold» de un valor).
  const resMulti = (calc.resultado?.plan?.piezas || []).filter(p => p.tipo === 'estrategia' || p.tipo === 'pesos').length > 1 || (calc.resultado?.plan?.piezas || []).some(p => p.tipo === 'pesos')   // §197: también los «Con pesos»; §279: y un solo bloque «Con pesos»
  const resLista = multi ? resMulti : ajustesDelResultado?.donde === 'lista' && !resMulti
  const motivoDer = motivoCalc   // §335
  const cifrasLista = (enLista || multi) && resLista && !motivoDer && !errores.length ? cifras : null   // §338: con algo en rojo, sin las cifras de antes
  // §343: UNA sola página a la derecha (fuera las pestañas «Tu dinero / Detalle»): PlanDetalle con apartados plegables; lo que era de
  // «Tu dinero» se monta aquí con las mismas cuentas y se le pasa hecho (paginaDerecha).
  const resultado = enLista || multi ? (<>
    {(motivoDer ? <div data-sin-motor-lista style={{ ...S.tarjeta, ...S.cuerpo, color: B.texto }}>{motivoDer}</div>
      : !cifrasLista ? <div data-sin-resultado style={{ ...S.tarjeta, ...S.cuerpo, ...S.secundario }}>{errores.length ? ESPERA_ERRORES : calc.error ? '' : 'Calculando tu plan…'}</div>
      : <>
        {!!pet.ignorado.length && <div data-aviso-lista-simple style={{ color: AMARILLO, display: 'flex', alignItems: 'center', gap: 2 }}>{avisoListaSimple(pet.ignorado, a1.ocioso)}<Ayuda texto={AYUDA_PLAN.listaSimple} etiqueta="Lo que todavía no cuenta con una lista"/></div>}
        {paginaDerecha(cifrasLista, true)}
      </>)}
  </>) : !cifras || errores.length ? (
    <div data-sin-resultado style={{ ...S.tarjeta, ...S.cuerpo, ...S.secundario }}>{!estrategia ? 'Elige una estrategia de tarjetas.' : errores.length ? ESPERA_ERRORES : calc.calculando || clave ? 'Calculando tu plan…' : 'Sin resultado todavía.'}</div>
  ) : paginaDerecha(cifras, false)   // §161: con un solo valor, lo mismo (sin la tabla por valor)
  function paginaDerecha(cifras, conLista) {
  const s = cifras.seis
  // §90: sin aportaciones (solo el dinero inicial), la TIR es el mismo número que el CAGR: ni su cifra ni su columna.
  const dineroRes = calc.resultado?.plan?.dinero, conTir = !!dineroRes && ((dineroRes.aportaciones?.frecuencia || 'ninguna') !== 'ninguna' || (dineroRes.extraordinarias || []).length > 0)
  const curvaG = conLista ? { ...cifras.curva, ...(sinOcioso ? { ociosoLiquidez: null } : {}) } : sinOcioso ? { ...cifras.curva, ociosoLiquidez: null } : cifras.curva
  const activoG = conLista ? (cifras.vista ? 'de la vista' : 'de la lista') : activoRes
  // §343: las dos cifras de «Tu dinero» que no están en la fila de «Detalle»: la TIR (con aportaciones) y «En el ocioso».
  const extraCifras = <>
    {conTir && <Cifra peq id="tir" color={colorSigno(s.tir)} titulo="Rentabilidad de tu dinero (TIR)" ayuda={AYUDA_PLAN.tir} valor={pct(s.tir)}/>}
    {!conLista && <Cifra peq id="ocioso" titulo="En el ocioso" ayuda={AYUDA_PLAN.enOcioso} valor={<span style={{ whiteSpace: 'nowrap' }}>{pct(cifras.enOcioso, 1)}<span style={{ fontSize: 13, fontWeight: 400, color: B.secundario }}> del tiempo</span></span>} sub={subOcioso(1)}/>}
    {/* §93: con una lista, la parte del dinero en el ocioso, de media. */}
    {conLista && (ests.length > 0) && <Cifra peq id="ocioso" titulo="En el ocioso" ayuda={AYUDA_PLAN.enOciosoLista} valor={<span style={{ whiteSpace: 'nowrap' }}>{pct(cifras.enOcioso, 0)}<span style={{ fontSize: 13, fontWeight: 400, color: B.secundario }}> de media</span></span>} sub={subOcioso(0) || (Number.isFinite(cifras.enOcioso) ? `de tu dinero · en valores, el ${pct(1 - cifras.enOcioso, 0)}` : undefined)}/>}
  </>
  const filasAlt = [...cifras.alternativas.filter(x => !(sinOcioso && x.id === 'OCIOSO_LIQUIDEZ')), ...(cifras.vista && filaReves ? [filaReves] : [])]
  const alternativas = { titulo: cifras.bloques ? 'Frente a cada parte solo y a no tener estrategia' : TITULO_ALTERNATIVAS,
    ayuda: `${conLista ? `${AYUDA_PLAN.alternativas} ${AYUDA_PLAN.bhLista}` : AYUDA_PLAN.alternativas}${cifras.bloques ? ` ${AYUDA_BLOQUES.soloBloque}` : ''}${cifras.conSinReglas ? ` ${AYUDA_PESOS.sinReglas}` : ''}${cifras.ociosoRegla ? ` ${AYUDA_OCIOSO_SIEMPRE}` : ''}`,
    resumen: filasAlt.filter(x => x.id !== 'PLAN').slice(0, 2).map(x => `${x.nombre} ${euros(x.final, 0)}`).join(' · ') || null,
    nodo: <>
      <div style={{ overflowX: 'auto' }}><table data-tabla="alternativas" style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr>{['', 'Final', 'CAGR', ...(conTir ? ['TIR'] : []), 'Peor caída', 'Impuestos', 'Comisiones'].map(h => <th key={h} style={cab}>{h}</th>)}<th style={cab}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>Órdenes<Ayuda texto={AYUDA_PLAN.ordenes} etiqueta="Órdenes"/></span></th></tr></thead>
        <tbody>{filasAlt.map(x => <tr key={x.id} data-fila={x.id} style={x.id === 'PLAN' ? { fontWeight: 700, color: B.titulo } : undefined}>
          <td style={celda}>{x.bloque ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: COLORES_BLOQUE[(x.bloque - 1) % COLORES_BLOQUE.length], flex: 'none' }}/>{x.nombre}</span> : cifras.vista && (AYUDA_BH_VISTA[x.id] || x.id === 'VISTA_REVES') ? <span data-ayuda-fila={x.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{x.nombre}<Ayuda texto={x.id === 'VISTA_REVES' ? AYUDA_REVES : AYUDA_BH_VISTA[x.id]} etiqueta={x.nombre}/></span> : x.nombre}</td><td style={{ ...celda, whiteSpace: 'nowrap', color: colorSigno(x.final - s.aportado) }}>{euros(x.final, 0)}</td><td style={{ ...celda, color: colorSigno(x.twr) }}>{pct(x.twr)}</td>{conTir && <td style={{ ...celda, color: colorSigno(x.tir) }}>{pct(x.tir)}</td>}<td style={{ ...celda, color: colorSigno(x.caida) }}>{pct(x.caida)}</td><td style={{ ...celda, whiteSpace: 'nowrap' }}>{euros(x.impuestos, 0)}</td><td style={{ ...celda, whiteSpace: 'nowrap' }}>{euros(x.costes, 0)}</td><td style={celda}>{x.ordenes}</td>
        </tr>)}
        {cifras.vista && estadoReves && <tr data-fila="VISTA_REVES" data-estado-reves><td style={celda}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{nombreReves(textoReves)}<Ayuda texto={AYUDA_REVES} etiqueta={nombreReves(textoReves)}/></span></td><td colSpan={conTir ? 7 : 6} style={{ ...celda, color: B.secundario }}>{estadoReves}</td></tr>}</tbody>
      </table></div>
      {cifras.vista && opcionesReves.length > 0 && <div data-elige-reves style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
        <span style={{ color: B.secundario }}>Probar también con un filtro de la vista al revés:</span>
        <select data-select-reves value={revesOk} onChange={e => setReves(e.target.value)} style={{ background: B.tarjeta, color: B.texto, border: '1px solid ' + B.borde, borderRadius: 6, padding: '3px 6px', fontSize: 13, width: 'auto', maxWidth: 340 }}>
          <option value="">Ninguno</option>
          {opcionesReves.map(o => <option key={o.id} value={o.id}>{o.texto}</option>)}
        </select>
        {cuentaReves && <span data-cuenta-reves style={{ color: B.secundario }}>{cuentaReves}</span>}
      </div>}
    </> }
  // §346: la rentabilidad de cada año de los Buy&Hold (el del valor o la lista, QQQ y SPY): no está en ningún otro sitio (las alternativas dan
  // el periodo entero). Con lista, también el de la lista o la vista (mismo nombre que su línea del gráfico).
  const bhAnios = (conLista ? ['activo', 'qqq', 'spy'] : ['qqq', 'spy']).filter(c => cifras.anios.some(x => Number.isFinite(x.bh?.[c])))
  const nomBh = (c) => nombreLinea(LINEAS_PLAN.find(l => l.k === c), activoG)
  const celdasBh = (x) => bhAnios.map(c => <td key={c} data-bh-anio={c} style={{ ...celda, color: colorSigno(x.bh?.[c]) || B.texto }}>{Number.isFinite(x.bh?.[c]) ? pct(x.bh[c]) : '—'}</td>)
  const anios = { ayuda: `${AYUDA_PLAN.anios}${bhAnios.length ? ' Las columnas «Buy&Hold» son lo que habría hecho cada año comprar y mantener ese símbolo con tu mismo dinero (las mismas filas de «Frente a no hacer nada», año a año).' : ''}`, resumen: `${cifras.anios.length} años`, nodo:
    <div style={{ overflowX: 'auto' }}><table data-tabla="anios" style={{ borderCollapse: 'collapse', width: '100%' }}>
      <thead><tr>{(conLista ? ['Año', 'Rentabilidad del plan', ...bhAnios.map(nomBh), 'Peor caída del plan en el año'] : ['Año', 'Rentabilidad del plan', 'Buy&Hold del valor', ...bhAnios.map(nomBh), 'Peor caída del plan en el año', 'Peor caída Buy&Hold', '% del año en el ocioso']).map(h => <th key={h} style={cab}>{h}</th>)}</tr></thead>
      <tbody>{cifras.anios.map(x => conLista ? <tr key={x.anio} data-anio={x.anio}><td style={celda}>{x.anio}</td><td style={{ ...celda, color: colorSigno(x.plan) || B.texto, fontWeight: 700 }}>{pct(x.plan)}</td>{celdasBh(x)}<td style={{ ...celda, color: colorSigno(x.caidaPlan) || B.texto }}>{pct(x.caidaPlan)}</td></tr>
        : <tr key={x.anio} data-anio={x.anio}><td style={celda}>{x.anio}</td><td style={{ ...celda, color: colorSigno(x.plan) || B.texto, fontWeight: 700 }}>{pct(x.plan)}</td><td style={{ ...celda, color: colorSigno(x.activo) || B.texto }}>{pct(x.activo)}</td>{celdasBh(x)}<td style={{ ...celda, color: colorSigno(x.caidaPlan) || B.texto }}>{pct(x.caidaPlan)}</td><td style={{ ...celda, color: colorSigno(x.caidaActivo) || B.texto }}>{pct(x.caidaActivo)}</td><td style={celda}>{pct(x.enOcioso, 1)}</td></tr>)}</tbody>
    </table></div> }
  const tramos = { ayuda: AYUDA_PLAN.tramos, nodo:
    <div style={{ overflowX: 'auto' }}><table data-tabla="tramos" style={{ borderCollapse: 'collapse', width: '100%' }}>
      <thead><tr>{['Tramo', 'CAGR de tu plan', ...(sinOcioso ? [] : ['El ocioso añadió'])].map(h => <th key={h} style={cab}>{h}</th>)}</tr></thead>
      <tbody>{cifras.tramos.map(t => <tr key={t.nombre} data-tramo={t.nombre}><td style={celda}>{t.nombre}</td><td style={{ ...celda, color: colorSigno(t.cagr) || B.texto }}>{pct(t.cagr)}</td>{!sinOcioso && <td style={{ ...celda, color: colorSigno(t.ocioso) || B.texto }}>{t.ocioso == null ? '—' : puntos(t.ocioso)}</td>}</tr>)}</tbody>
    </table></div> }
  // §344: lo que va debajo del gráfico con los botones «Dónde está tu dinero» y «Dinero ocioso» (antes, tarjetas aparte en «Detalle»).
  const franjasDe = () => detalle ? { donde: detalle.donde ? { donde: detalle.donde, ocioso: detalle.ocioso?.simbolo || 'LIQUIDEZ' } : null, regla: detalle.ociosoRegla || null,
    ayudaDonde: detalle.bloques ? `${AYUDA_DETALLE.dondeEsta} ${AYUDA_DETALLE.dondeBloques}` : AYUDA_DETALLE.dondeEsta, ayudaOcioso: AYUDA_DETALLE.ociosoRegla } : null
  const caidas = conLista ? null : { titulo: 'Cuando tu estrategia cae, ¿qué hace el ocioso?', ayuda: AYUDA_PLAN.caidas, nodo: <>
    {sinOcioso ? <div data-sin-ocioso style={{ color: B.texto }}>{SIN_OCIOSO}</div> : <div data-frase-caidas style={{ marginBottom: 8, color: B.texto }}>{fraseCaidas(cifras, ociosoRes)}</div>}
    {!sinOcioso && cifras.caidas.length > 0 && <div style={{ overflowX: 'auto' }}><table data-tabla="caidas" style={{ borderCollapse: 'collapse', width: '100%' }}>
      <thead><tr>{['Desde (pico)', 'Hasta (valle)', 'Tu estrategia', `El ocioso (${ociosoRes === 'LIQUIDEZ' ? 'liquidez' : ociosoRes})`, 'Recupera el pico'].map(h => <th key={h} style={cab}>{h}</th>)}</tr></thead>
      <tbody>{cifras.caidas.map(c => <tr key={c.pico} data-caida={c.pico}><td style={celda}>{fechaCorta(c.pico)}</td><td style={celda}>{fechaCorta(c.valle)}</td><td style={{ ...celda, color: ROJO }}>{pct(c.caida)}</td>
        <td style={{ ...celda, color: c.ocioso > 0 ? VERDE : c.ocioso < 0 ? ROJO : B.texto }}>{c.ocioso > 0 ? '+' : ''}{pct(c.ocioso)}</td><td style={celda}>{c.recuperacion ? fechaCorta(c.recuperacion) : 'todavía no'}</td></tr>)}</tbody>
    </table></div>}
  </> }
  return <PlanDetalle estrategiaVelas={estrategiaVelas} detalle={detalle} viejas={cifrasViejas} onIrAValor={onIrAValor} inicial={inicial?.detalle || null} nombre={nombreDe(actual) || null} version={version} altoBarra={ALTO_BARRA_COL}
    grafico={{ ayuda: conLista ? `${AYUDA_PLAN.graficoLista} ${AYUDA_PLAN.franjaLista}` : `${AYUDA_PLAN.grafico} ${AYUDA_PLAN.franja}`, nodo: <GraficoPlan curva={curvaG} activo={activoG} finales={finalesDe(cifras)} visibles={lineasVisibles} proporcion={conLista} conOcioso={(ests.length > 0)} franjas={franjasDe()}/> }}
    leyenda={<Leyenda curva={curvaG} activo={activoG} visibles={lineasVisibles} onMarca={marcaLinea} proporcion={conLista} conOcioso={(ests.length > 0)} franjas={franjasDe()}/>}
    extraCifras={extraCifras} fechaCaida={fechaCorta(s.caidaPctValle)} alternativas={alternativas} anios={anios} tramos={tramos} caidas={caidas}/>
  }

  return (
    <div ref={pagina} className="bp-pagina" style={{ ...S.pagina, '--bp-arriba': arriba != null ? `${arriba}px` : undefined }} data-pantalla="plan">
      {/* §135: al comparar, sin la cabecera de pasos (es de la estrategia) ni las pestañas de planes (se eligen con los círculos). */}
      {!comparando && <CabeceraPasos zona="plan" plan={nombreDe(actual) || null} onVolver={(donde) => pide({ tipo: 'volver', donde })}/>}
      {comparando ? falloPlanes && <div data-fallo-planes style={{ color: ROJO, marginBottom: 10 }}>✕ {falloPlanes}</div> : pestanasPlanes}
      {comparando ? <ComparaPlanes planes={todosComp} elegidos={comp.elegidos || []} refs={comp.refs} resultados={resComp} prueba={pruebaComp} log={comp.log} modo={comp.modo} plegado={comp.plegado} tema={tema} vista={comp.vista || 'tarjetas'}
        onVista={x => setComp(c => ({ ...c, vista: x }))} onGuardarCopia={ctx ? pideGuardarCopia : null} onPlegar={x => setComp(c => ({ ...c, plegado: x }))}
        onElegir={id => setComp(c => ({ ...c, elegidos: alterna(c.elegidos || [], id) }))} onRef={id => setComp(c => ({ ...c, refs: c.refs.includes(id) ? c.refs.filter(x => x !== id) : [...c.refs, id] }))}
        onLog={x => setComp(c => ({ ...c, log: x }))} onModo={x => setComp(c => ({ ...c, modo: x }))} onVolver={() => setComparando(false)}
        onAbrir={id => { const c = claveDe(id); if (c === actual) setComparando(false); else pide({ tipo: 'anadir', id }) }} onDuplicar={id => pideDuplicar(claveDe(id))}/> : <>
      {avisosDe(uso)}
      {errorCalculo}
      </>}
      {/* §49, §50 y §143: en escritorio (≥ 1000 px), esta página tiene el alto de la ventana menos lo de encima; con el plan abierto no se
          desplaza y cada columna (ajustes y resultados) lleva su propia barra; al comparar o sin plan abierto, se desplaza la página; en el
          móvil, nada fijo y se desplaza la ventana, como antes. */}
      {/* §90: las piezas del Backtesting en la parte con lista, con letra más grande y más clara SOLO aquí (el Backtesting no cambia). */}
      {<style>{[[8, 12], [9, 12], [10, 12], [11, 13], [12, 13]].map(([de, a]) => `[data-lista] [style*="font-size:${de}px"], [data-lista] [style*="font-size: ${de}px"] { font-size: ${a}px !important }`).join(' ') + ' [data-lista] { --text3: var(--bd-secundario, #a9c3d6); --text2: var(--bd-texto, #c6dbea) }'}</style>}
      {/* §178: las piezas del Backtesting llevan algunos colores de texto escritos tal cual (pensados para su fondo azul oscuro); dentro
          del plan se cambian por los del tono (☀/☾). El Backtesting suelto no cambia. */}
      <style>{COLORES_PIEZAS}</style>
      <style>{`.bp-avisos { flex-direction: row } @media (max-width: 700px) { .bp-avisos { flex-direction: column; align-items: flex-start !important } }
/* §80: las piezas del Backtesting, en su caja oscura de siempre. */
.bp-mc { --bg: var(--bd-caja, #080c14); --bg2: var(--bd-tarjeta, #0d1520); --bg3: var(--bd-cabecera, #111d2e); --border: var(--bd-borde, #1a2d45); --border2: var(--bd-borde, #243d5c);
  --text: var(--bd-texto, #e2eaf5); --text2: var(--bd-secundario, #7a9bc0); --text3: var(--bd-apagado, #6a8aa8); --accent: var(--bd-enlace, #00d4ff);
  background: var(--bg); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; color: var(--text) }
/* §189: sus casillas y desplegables llevan un fondo oscuro escrito tal cual: dentro del plan, el del tono (en claro no se leían). */
.bp-mc input:not([type="checkbox"]):not([type="radio"]), .bp-mc select { background: ${B.fondo} !important; border-color: var(--border) !important; color: var(--text) !important }
@media (min-width: 1000px) { .bp-pagina { box-sizing: border-box; height: calc(100vh - var(--bp-arriba, 56px)); flex: none !important }
  /* §143: con el plan abierto, la página NO se desplaza: lo de arriba queda fijo y cada columna tiene su barra, sin pasarse la rueda. */
  .bp-pagina:has(> .bp-cols) { display: flex; flex-direction: column; overflow: hidden !important }
  .bp-pagina:has(> .bp-cols) > * { flex-shrink: 0 }
  .bp-pagina > .bp-cols { flex: 1 1 0; min-height: 0; flex-wrap: nowrap !important; align-items: stretch !important }
  .bp-izq, .bp-der { overflow-y: auto; overscroll-behavior: contain; padding-right: 4px }
  .bp-der > * { flex-shrink: 0 }
  /* §174: «Ocultar el panel» y «Tu dinero / Detalle», siempre visibles arriba de su columna. */
  .bp-fijo { position: sticky; top: 0; z-index: 6 } }
/* §189: el borde arrastrable del panel: una raya que se ve al pasar el ratón; en pantallas estrechas no hay. */
.bp-borde { background: linear-gradient(to right, transparent 3px, ${B.borde} 3px, ${B.borde} 5px, transparent 5px); opacity: 0.35; transition: opacity 0.15s }
.bp-borde:hover { opacity: 1; background: linear-gradient(to right, transparent 2px, ${B.enlace} 2px, ${B.enlace} 6px, transparent 6px) }
@media (max-width: 999px) { .bp-borde { display: none } }`}</style>
      {comparando ? null : actual ? <div className="bp-cols" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* §165: el panel de la izquierda se puede plegar a una franja estrecha (se recuerda en este navegador). Plegado sigue montado (oculto), así no pierde nada. */}
        {panelOculto && <button type="button" data-abre-panel onClick={() => ponPanelOculto(false)} title="Ver otra vez «Cartera» y «Tu dinero»" aria-label="Ver el panel de la izquierda"
          style={{ flex: '0 0 34px', alignSelf: 'stretch', minHeight: 240, background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, color: B.secundario, cursor: 'pointer', fontFamily: B.letra, fontSize: 13, writingMode: 'vertical-rl', transform: 'rotate(180deg)', padding: '10px 0' }}>▶ Cartera · Tu dinero</button>}
        <div data-columna="izquierda" ref={izqRef} data-ancho={anchoIzq ?? ''} className="bp-izq" style={{ ...(anchoIzq ? { flex: `0 0 ${anchoIzq}px`, maxWidth: ANCHO_MAX } : { flex: '1 1 340px', maxWidth: 520 }), minWidth: 0, ...(panelOculto ? { display: 'none' } : {}) }}>
          {/* §174: a la misma altura que «Tu dinero / Detalle» y, como ellas, fija arriba al bajar por la columna. */}
          <div className="bp-fijo" data-barra-izq style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', height: ALTO_BARRA_COL, boxSizing: 'border-box', marginBottom: 10, background: B.fondo }}><button type="button" data-oculta-panel onClick={() => ponPanelOculto(true)} title="Pliega «Cartera» y «Tu dinero» para que los gráficos y las tablas usen todo el ancho" style={{ fontFamily: B.letra, fontSize: 12, padding: '3px 9px', borderRadius: 6, cursor: 'pointer', border: `1px solid ${B.borde}`, background: B.fondo, color: B.secundario }}>◀ Ocultar el panel</button></div>
          {dinero}{bloques}
          <div data-asi-abajo style={{ marginTop: 14 }}>{asiSeLee}</div></div>   {/* §343: «Así se lee tu plan», a la izquierda debajo de todo y plegado (pedido por Sergi al ver §342) */}
        {!panelOculto && <div data-borde-panel className="bp-borde" role="separator" aria-orientation="vertical" aria-label="Arrastra para cambiar el ancho del panel" onMouseDown={arrastraBorde} onDoubleClick={anchoNormal}
          title="Arrastra para estrechar o ensanchar el panel de la izquierda. Doble clic: el ancho de siempre." style={{ flex: '0 0 8px', alignSelf: 'stretch', cursor: 'col-resize', margin: '0 -12px 0 -8px', position: 'relative', zIndex: 5 }}/>}
        <div data-columna="derecha" className="bp-der" style={{ flex: '2 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {eligiendo ? <div data-sin-resultado="eligiendo" style={{ ...S.tarjeta, ...S.cuerpo, ...S.secundario }}>Elige a la izquierda cómo quieres invertir tu dinero.</div> : resultado}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
            <BotonCopiar obtenerTexto={texto} titulo="Copia en texto plano todos los ajustes, el plan y sus cifras"/>
          </div>
        </div>
      </div> : orden && <div data-sin-pestanas style={{ ...S.tarjeta, ...S.cuerpo, ...S.secundario, marginTop: 6, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>Ningún plan abierto. Pulsa «+ Añadir plan».{hayComparar && botonComparar}</div>}
      {pregunta && (
        <Pregunta id="sin-guardar" texto={`Tienes cambios sin guardar en «${nombreDe(actual)}».`} aviso={pregunta.fallo ? falloGuardar : null}
          extra={!fila ? <input type="text" aria-label="Nombre del plan" placeholder="Nombre del plan" maxLength={200} value={nombreNuevo} onChange={e => setNombreNuevo(e.target.value)} style={{ ...campo, width: '100%', boxSizing: 'border-box', marginBottom: 16 }}/> : null}>
          <button data-salida="guardar" disabled={!puedeGuardar || (!fila && !nombreLimpio(nombreNuevo))} onClick={() => responde('guardar')} style={puedeGuardar && (fila || nombreLimpio(nombreNuevo)) ? S.botonVerde : S.botonDesactivado}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button data-salida="salir" disabled={guardando} onClick={() => responde('salir')} style={S.boton}>Salir sin guardar</button>
          <button data-salida="cancelar" disabled={guardando} onClick={() => responde('cancelar')} style={S.boton}>Cancelar</button>
        </Pregunta>)}
      {ventana && (
        <Pregunta id="nombre-plan" texto={ventana === 'nuevo' ? 'Guardar este plan' : ventana.renombra ? `Cambiar el nombre de «${nombreDe(ventana.renombra)}»` : ventana.copia ? `Guardar «${copiasComp.find(x => mismoId(x.id, ventana.copia))?.nombre || 'la copia'}» como plan nuevo` : `Duplicar «${nombreDe(ventana.duplica)}»`} aviso={falloGuardar} detalle={ventana.renombra && idDe(ventana.renombra) != null ? 'Se cambia al momento. Si tienes otros cambios sin guardar, siguen pendientes.' : undefined}
          extra={<input type="text" autoFocus aria-label="Nombre del plan" placeholder="Nombre del plan" maxLength={200} value={nombreNuevo} onChange={e => setNombreNuevo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') guardaVentana(); if (e.key === 'Escape') limpiaDialogos() }} style={{ ...campo, width: '100%', boxSizing: 'border-box', marginBottom: 16 }}/>}>
          <button data-boton="confirmar-nombre" disabled={guardando || !nombreLimpio(nombreNuevo)} onClick={guardaVentana} style={!guardando && nombreLimpio(nombreNuevo) ? S.botonVerde : S.botonDesactivado}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button onClick={limpiaDialogos} style={S.boton}>Cancelar</button>
        </Pregunta>)}
      {borrando && (
        <Pregunta id="borrar-plan" texto={`¿Borrar «${nombreDe(borrando)}»? Se borra de la base y no se puede deshacer.`} detalle="Para quitarlo solo de la vista, usa la ×." aviso={falloGuardar}>
          <button data-boton="si-borrar" disabled={guardando} onClick={borra} style={{ ...S.botonVerde, background: C.rojoFuerte, borderColor: C.rojoFuerte, color: '#fff' }}>{guardando ? 'Borrando…' : 'Sí, borrar'}</button>
          <button onClick={limpiaDialogos} style={S.boton}>Cancelar</button>
        </Pregunta>)}
    </div>
  )
}

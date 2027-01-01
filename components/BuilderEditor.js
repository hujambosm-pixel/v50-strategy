// components/BuilderEditor.js — el paso 1 del Builder, «Crear la estrategia»: el EDITOR POR TARJETAS (V9.1043, V9.1044;
// docs/builder.md, §10 y §11), con el estilo de lib/builder/estilo.js. Es otra forma de ver y editar la MISMA definición del
// editor visual (formato 1, motor 1): leer no cambia nada y cada tarjeta reescribe solo su parte (lib/builder/tarjetas.js). Tres
// columnas (en móvil, una debajo de otra): el catálogo de condiciones; las tarjetas «Solo opero cuando…», «Compro cuando…»,
// «Cómo compro» (V9.1045; §374: justo debajo de «Compro cuando…»), «Vendo cuando…», «Protección» y la línea de ejecución; y «La regla, en una frase», la comprobación y «Guardar y pasar al paso 2».
// Cada fila va en UNA línea: solo se editan los números, el símbolo y el tipo de media (los desplegables llevan width: auto,
// porque la hoja de estilos de la app les pone width: 100%). Lo poco habitual (orden límite, compra al cierre, el optimizador y
// sus rangos, piezas que se encienden con un parámetro) no está aquí: se conserva siempre y se ve en el Editor clásico (la pestaña
// «Editor»). Guardar es lo mismo que en el editor de siempre (/api/strategies, que valida otra vez); si la estrategia ya está en
// una prueba congelada y cambia su regla, se crea una versión nueva (lib/builder/versiones.js).
// V9.1054: todo eso es la pestaña «Tarjetas»; al lado, «Señales en el gráfico» (components/BuilderSenales.js, con las cifras de
// «Backtest de un valor» y las casillas para probar números sin tocar la estrategia) y «Dibujo de la regla» (components/BuilderDibujo.js).
// V9.1073: arriba, en la fila del título y en las tres pestañas, la barra del estado («Sin cambios» o «Probando cambios sin guardar»,
// con la lista corta: lib/builder/barraCambios.js), «Volver a los guardados» (deshace las tarjetas Y las casillas) y «Guardar en la
// estrategia» (guardaValores: las tarjetas con las casillas; se sigue en la misma pestaña).
//   fila: la estrategia de partida ({ id?, name, description, definition, params, copiaDe? }).
//   Para las pruebas de montaje: estadoInicial (lo editado: { def, valores, nombre, descripcion }), enPruebaInicial (los nombres
//   de las pruebas donde está; si no, se buscan por la huella) y buscarInicial.
import { useState, useEffect, useMemo, useRef } from 'react'
import { patronesDeRegla } from '../lib/patronesGrafico'   // §400
import { B, C, S } from '../lib/builder/estilo'
import { CabeceraPasos } from './BuilderPanel'
import { validaDefinicion, valoresDe, esquemaDe } from '../lib/editor/definicion'
import { GRUPOS, buscaCatalogo, nombreCond, explicacionCond, filaNueva, soloDelValor, leeCompra, escribeCompra, leeFiltro, escribeFiltro, cambiaIndice, INDICES, nombreQuien,
  leeVenta, escribeVenta, leeProteccion, leeOrden, ponModoOrden, ponAjuste, ponVelasOrden, CANCELAR_DEFECTO, ponCancelar, TIPOS_VENTA, VENTA_EN_PROTECCION, AJUSTES_VENTA, CANCELAR_VENTA_DEFECTO, leeOrdenVenta, ponModoVenta, ponAjusteVenta, ponCancelarVenta, vendeConOrden, vendePorSenal, ejemploStop, vigilaDesdeLaCompra, ponVigilancia, AJUSTES, fraseCompra, TIPOS_STOP, CAMPOS_STOP_TARJETA, numeroStop, anadeStopDef, cambiaTipoStopDef, quitaStopDef, ponNumeroStop, ponSalida, DEFECTO_PROTECCION,
  opcionesClasico, frasesClasico, fraseStopTarjeta, erroresFila, erroresProteccion, cuentaErroresProteccion, fraseRegla, faltaPatronOrden,
  datosSuficientes, aTexto, mueve, ORDEN_IGUAL, ORDEN_VENTA, ORDEN_STOPS, ORDEN_STOPS_MAS_ALTO, AYUDA_MODO_STOPS, leeModoStops, ponModoStops, PIEZAS, TIPOS_ORDEN, ponNivelOrden, avisoIndices, COMO_FILTRAR_INDICE, combinacionesImposibles, emaDelNivel, ponEmaNivel, trailingDe, ponDesdeAtr, trailingClasico, condTrailing, ponCondTrailing, TRAILING_CLASICO, ponRetira, ponSinPerdidas, limpiaRetira, camposStop, AYUDA_EMA_NIVEL, AYUDA_RETIRA, AYUDA_SIN_PERDIDAS } from '../lib/builder/tarjetas'
import { partesNombre, planGuardado } from '../lib/builder/versiones'
import { leerCombinaciones } from '../lib/combinaciones'
import { resumenDe } from '../lib/buscador'
import { ctxConSesion, hayConfigSupabase } from '../lib/supabase'
import { respondeSalida } from '../lib/tesis'
import { Pregunta } from './VentanaPregunta'
import { PERIODOS_DEFECTO } from '../lib/editor/lotes'
import Ayuda from './BuilderAyuda'
import { SelectorVelasDefecto } from './BarraGrafico'   // §398
import BuilderDibujo from './BuilderDibujo'
import BuilderSenales from './BuilderSenales'
import ConLimpiar from './LimpiarBusqueda'
import ProteccionPanel from './ProteccionPanel'
import { Fila, Numero, BotonEnlace, ASA, entrada, mini, esParametro, val } from './BuilderFila'   // §151: la fila de condición, en su archivo
import { propagaEnlaces, estadoEnlaces, enlazaUso, opcionesCasillas } from '../lib/builder/enlaces'
import { conCasillas, hayCambios, listaCambios, resumenCambios } from '../lib/builder/barraCambios'
// §148: ya no se importa esSemanal: «Usar en un plan» vale también para las semanales.

const AZUL = C.azul, NARANJA = C.naranja, MORADO = C.moradoCaja, ROJO = C.rojo, AMARILLO = C.amarillo
// V9.1049: Protección con su color, un verde azulado (ni el rojo de los errores ni el amarillo de los avisos; contraste alto sobre el
// fondo oscuro), y Cómo compro en gris. Los colores de cada bloque de «La regla, en una frase».
export const VERDE_AZULADO = C.verdeAzulado, GRIS = C.grisSuave
export const COLOR_BLOQUE = Object.freeze({ filtro: MORADO, compra: AZUL, orden: GRIS, venta: NARANJA, ordenVenta: GRIS, proteccion: VERDE_AZULADO })
const TITULO_BLOQUE = Object.freeze({ filtro: 'Solo opero cuando…', compra: 'Compro cuando…', orden: 'Cómo compro', venta: 'Vendo cuando…', ordenVenta: 'Cómo vendo', proteccion: 'Protección' })
// La regla por bloques: un párrafo por bloque con la marca de su color (la usan el editor y «Mis estrategias»).
export function ReglaPorBloques({ partes, tamano = 14 }) {
  return (
    <div data-regla="true" style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.5, fontSize: tamano }}>
      {partes.map((p, k) => (
        <div key={k} data-parte={p.tipo} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <span aria-label={TITULO_BLOQUE[p.tipo] || ''} title={TITULO_BLOQUE[p.tipo] || ''} style={{ width: 10, height: 10, borderRadius: 3, marginTop: tamano * 0.42, flexShrink: 0, background: COLOR_BLOQUE[p.tipo] || B.borde }}/>
          <span style={{ color: B.texto }}>{p.texto}</span>
        </div>
      ))}
    </div>
  )
}
const copia = (x) => JSON.parse(JSON.stringify(x))
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`
// Las etiquetas de los campos con la letra del Builder (la hoja de estilos de la app pone a los label letra monoespaciada y pequeña).
const etiquetaCampo = { display: 'inline-flex', flexDirection: 'row', alignItems: 'center', fontFamily: B.letra, fontSize: B.base, fontWeight: 600, color: B.titulo }
const fechaCorta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const AYUDA_FILTRO = 'Cada fila dice de quién es: un índice (QQQ, SPY…) o «Este valor». Se tienen que cumplir todas. Si no se cumplen, no compro nada, aunque se cumpla «Compro cuando…». No obligan a vender lo que ya tengo.'
// La línea de ejecución dice lo que esté elegido en «Cómo compro» y en la vigilancia de los stops.
// V9.1067: el «?» de la orden en la línea del SuperTrend.
// §403: la orden en la entrada del patrón.
export const AYUDA_ORDEN_PATRON = 'Compra el mismo día en que rompe el patrón que pusiste en «Compro cuando…», como una orden puesta de antemano en su nivel: el techo de la base ajustada, el asa de la taza, la línea de arriba de la bandera el máximo de la vela de la señal de «Rompe el retroceso» o la orden del triángulo, la cuña, el cambio de estructura, la base plana larga o el VCP (en el máximo de la vela que cerró sobre su línea de arriba, sobre el último máximo más bajo, sobre el techo de la base o sobre el pivote del VCP, y que baja con cada vela de máximo más bajo). Si ese día la vela abre ya por encima, compras a la apertura. Las demás condiciones de «Compro cuando…» (y los filtros) se miran al cierre del día anterior. El pivote episódico compra al cierre del día del hueco. Son los mismos días que «Han roto hoy» del screener. Ejemplo: base con techo en 108 € y suelo en 100 €, lista al cierre del lunes; el martes abre a 107,50 € y sube a 110 € → compras a 108 €; con el stop del patrón, en 100 € (arriesgas 8 ÷ 108 = 7,4 %). Si el martes abriera a 109 €, comprarías a 109 €. Con «a la apertura de la vela siguiente» comprarías el miércoles, más tarde y normalmente más caro.'
export const AYUDA_ORDEN_ST = 'Con el SuperTrend bajista, su línea va POR ENCIMA del precio (la roja). Esta orden compra en cuanto el máximo de una vela toca esa línea, sin esperar al cierre: a ese precio, o a la apertura si la vela abre ya por encima. Con el SuperTrend alcista no hay orden (su línea va por debajo). Ejemplo: con SuperTrend (10, 3), la línea roja al cierre de ayer está en 105 €; hoy el precio sube a 105,30 € → compro a 105 €; si hoy abre a 106 €, compro a 106 €. Las filas de «Compro cuando…» pasan a ser opcionales.'
export const lineaEjecucion = (def) => `La señal se mira al cierre de cada vela. ${leeOrden(def).modo === 'maximo' ? 'Se compra con la orden en el máximo de «Cómo compro»' : leeOrden(def).modo === 'ruptura' ? 'Se compra en cuanto el precio supera el nivel de ruptura de «Cómo compro» (sin esperar al cierre)' : leeOrden(def).modo === 'swing' ? 'Se compra en cuanto el precio supera el último máximo de swing confirmado de «Cómo compro» (sin esperar al cierre)' : leeOrden(def).modo === 'supertrend' ? 'Se compra en cuanto el precio toca la línea del SuperTrend de «Cómo compro» (sin esperar al cierre)' : leeOrden(def).modo === 'lineaBajista' ? 'Se compra en cuanto el precio supera la línea de tendencia bajista de «Cómo compro» (sin esperar al cierre)' : leeOrden(def).modo === 'patron' ? 'Se compra el día en que rompe el patrón de «Compro cuando…», a su nivel (sin esperar al cierre)' : 'Se compra a la apertura de la vela siguiente'} y se vende ${vendeConOrden(def) ? 'con la orden en el mínimo de «Cómo vendo» (los stops y el objetivo, en cuanto el precio llega)' : vendePorSenal(def) ? 'a la apertura de la vela siguiente a la señal de venta (los stops y el objetivo, en cuanto el precio llega)' : leeProteccion(def).stops.length || leeProteccion(def).objetivo.estado !== 'ninguno' ? 'en cuanto el precio llega al stop o al objetivo que tenga' : 'solo al final del periodo'}. Los stops y las salidas se vigilan ${vigilaDesdeLaCompra(def) ? 'ya en la vela de la compra' : 'desde la vela siguiente a la compra'}.`
const AYUDA_VIGILANCIA = '«Ya en la vela de la compra»: si el mismo día de la compra el precio toca el stop o se cumple una salida, se vende ese día. «Desde la vela siguiente a la compra»: el día de la compra no se mira nada; los stops y las salidas cuentan a partir del día siguiente.'
// V9.1129: los «?» de los desplegables de «Cómo compro» y de «Stop de pérdidas»: todas sus opciones, cada una con una línea y un ejemplo.
const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1)
const listaOpciones = (dato, opciones) => <span {...{ [dato]: '' }} style={{ display: 'block' }}>{opciones.map((o, k) => (
  <span key={k} style={{ display: 'block', marginTop: k ? 8 : 0 }}><strong style={{ color: B.titulo }}>{o.nombre}.</strong> {o.linea} Ejemplo: {minuscula(o.ejemplo)}</span>
))}</span>
export const AYUDA_OPCIONES_ORDEN = listaOpciones('data-ayuda-opciones-orden', TIPOS_ORDEN)
export const AYUDA_OPCIONES_VENTA = listaOpciones('data-ayuda-opciones-venta', TIPOS_VENTA)   // §470
const AYUDA_ORDEN_VENTA = 'La orden se pone al cierre de la vela de la señal de venta, en su mínimo, y rige desde la vela siguiente. Nunca baja: si hay otra señal de venta con el mínimo más alto, sube a ese. Si también hay un stop, vende el que esté más alto, porque el precio llega antes a él. Ejemplo: orden en 48 € y stop en 45 € → si el precio baja a 44 €, vendes a 48 €.'
export const AYUDA_OPCIONES_STOP = listaOpciones('data-ayuda-opciones-stop', TIPOS_STOP)
const AYUDA_ORDEN = 'La orden de compra se pone en el máximo de la vela de la señal: compra si en las velas siguientes el precio llega ahí (si una vela abre ya por encima, a la apertura). Cada vela que pasa sin comprar puede: no moverse, bajar al máximo de la última vela si es más bajo, o subir si es más alto. Ejemplo: la vela de la señal tiene máximo en 52 € → orden en 52 €. Al día siguiente el máximo es 51 € y no llega → con «no se mueve» sigue en 52 €; con «baja…» pasa a 51 €. Al otro día sube a 53 € → compra a 52 € o a 51 € según lo elegido. Si se cumple la condición de cancelar (p. ej., el cierre queda bajo su EMA 20), la orden se quita sin comprar.'

// Lo que se edita: la definición (copia), los valores, el nombre y la descripción.
export const estadoDe = (fila) => ({ def: copia(fila.definition), valores: params(fila.params), nombre: fila.name || '', descripcion: fila.description || '' })

// soltar (V9.1049): mientras se arrastra, { puede, onDragOver, onDrop, onDragLeave }: si puede, se ilumina; si no, sale en gris.
function Tarjeta({ titulo, color, derecha, children, datos, soltar = null }) {
  const estiloSoltar = !soltar ? {} : soltar.puede ? { boxShadow: `0 0 0 2px ${color || B.siguienteBorde}`, background: B.siguienteFondo } : { opacity: 0.45, filter: 'grayscale(1)' }
  return (
    <div {...datos} data-soltar={soltar ? (soltar.puede ? 'si' : 'no') : undefined} onDragOver={soltar?.onDragOver} onDrop={soltar?.onDrop} onDragLeave={soltar?.onDragLeave}
      style={{ ...S.tarjeta, marginBottom: 14, borderTop: color ? `3px solid ${color}` : undefined, transition: 'box-shadow 0.1s', ...estiloSoltar }}>
      <div style={{ ...S.cabeceraTarjeta, display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', color: color || B.titulo }}>
        <span>{titulo}</span>{derecha && <span style={{ marginLeft: 'auto', fontWeight: 400, fontSize: 13, color: B.secundario }}>{derecha}</span>}
      </div>
      <div style={S.cuerpo}>{children}</div>
    </div>
  )
}

export default function BuilderEditor({ fila, estrategias = [], apiFetch, enlaceTesis = null, salida = null, onVolver, onGuardada, onPaso2 = null, onPaso3 = null, estadoInicial = null, buscarInicial = '', menuInicial = null, abiertosInicial = null, ayudaInicial = null, anadiendoInicial = null, arrastreInicial = null, cargaSimbolos = null, cargaVelas = null, comisiones = null, pestanaInicial = 'tarjetas', panelInicial = null, senalesInicial = null, dibujoInicial = null, cambiosInicial = null, entradaBuilder = 0, sueltosInicial = null }) {
  const [est, setEst] = useState(() => estadoInicial || estadoDe(fila))
  const orig = useRef(null); if (!orig.current) orig.current = estadoDe(fila)
  const { def, valores } = est
  // V9.1067: los parámetros enlazados (lib/builder/enlaces.js): un número cambiado en un uso enlazado se cambia en todo su grupo.
  // `sueltos`: los usos soltados (solo en pantalla: no se guarda). Al abrir, los usos con los mismos números salen enlazados.
  const [sueltos, setSueltos] = useState(() => new Set(sueltosInicial || [])), sueltosR = useRef(sueltos)
  sueltosR.current = sueltos
  const setDef = (d) => setEst(e => { const nuevo = typeof d === 'function' ? d(e.def) : d; let v = {}; try { v = valoresDe(e.def, e.valores) } catch (_) {} return { ...e, def: propagaEnlaces(e.def, nuevo, v, sueltosR.current) } })
  const tocaEnlace = (id, estado) => {
    if (estado === 'enlazado') { setSueltos(s => new Set([...s, id])); return }
    setEst(e => { let v = {}; try { v = valoresDe(e.def, e.valores) } catch (_) {} const r = enlazaUso(e.def, v, sueltosR.current, id); setSueltos(r.sueltos); return { ...e, def: r.def } })
  }
  // Un parámetro con nombre (V9.1053): se cambia su valor. Si vuelve al de la estrategia guardada y allí no estaba escrito (salía
  // de su valor por defecto), se quita otra vez, para que los valores queden como los guardados.
  const ponValor = (nombre, v) => setEst(e => {
    const vs = { ...e.valores, [nombre]: v }
    let porDefecto; try { porDefecto = valoresDe(orig.current.def, orig.current.valores)[nombre] } catch (_) {}
    if (!(nombre in orig.current.valores) && v === porDefecto) delete vs[nombre]
    return { ...e, valores: vs }
  })
  // Una casilla de número fuera de las filas (stops, orden, objetivo, tiempo): si lo guardado es un parámetro, su valor; si no, el número.
  const numeroEn = (actual, v, escribe) => esParametro(actual) ? ponValor(actual.slice(1), v) : setDef(escribe)
  const intervalo = valores.intervalo === 'semanal' ? 'semanal' : 'diario'
  const [modoCompraUI, setModoCompraUI] = useState(() => leeCompra(def).modo || 'todas')
  const [trailLibre, setTrailLibre] = useState({})   // §298: stops que sube «con otra condición» elegidos en esta pantalla (aunque aún sea la de la media)
  const [modoVentaUI, setModoVentaUI] = useState(() => leeVenta(def).modo || 'alguna')
  const [buscar, setBuscar] = useState(buscarInicial)
  // V9.1065: al volver a entrar en el Builder (entradaBuilder cambia), el buscador del catálogo, vacío.
  const entradaVista = useRef(entradaBuilder)
  useEffect(() => { if (entradaBuilder !== entradaVista.current) { entradaVista.current = entradaBuilder; setBuscar('') } }, [entradaBuilder])
  const [abiertos, setAbiertos] = useState(() => abiertosInicial === 'todos' ? Object.fromEntries(GRUPOS.map(g => [g.id, true])) : {})
  const [anadiendo, setAnadiendo] = useState(anadiendoInicial)
  // V9.1054: tres pestañas: «Tarjetas», «Señales en el gráfico» y «Dibujo de la regla» (panelInicial: el nombre de V9.1050).
  const [pestana, setPestana] = useState(panelInicial || pestanaInicial)
  // Las casillas de prueba de «Señales en el gráfico» ({ clave: valor }): viven aquí mientras el editor está abierto (así no se
  // pierden al cambiar de pestaña) y nunca se guardan solas; al salir y volver a entrar, se empieza sin ninguna.
  const [cambiosPrueba, setCambiosPrueba] = useState(cambiosInicial || {})
  const [msgValores, setMsgValores] = useState(null)
  const cajaAnadir = useRef(null)
  // Arrastrar (V9.1049): lo que se arrastra ({ tipo: 'cond', clave } del catálogo, { tipo: 'fila', tarjeta, k } o { tipo: 'stop', k })
  // y dónde quedaría ({ tarjeta, pos }: la línea que lo marca).
  const [arrastre, setArrastre] = useState(arrastreInicial)
  const [destino, setDestino] = useState(null)
  // El cuadro «¿Añadir a…?» se cierra con «Cancelar», al pulsar fuera o con Esc.
  useEffect(() => {
    if (!anadiendo) return
    const fuera = (e) => { if (cajaAnadir.current && !cajaAnadir.current.contains(e.target)) setAnadiendo(null) }
    const tecla = (e) => { if (e.key === 'Escape') setAnadiendo(null) }
    document.addEventListener('mousedown', fuera); document.addEventListener('touchstart', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('touchstart', fuera); document.removeEventListener('keydown', tecla) }
  }, [anadiendo])
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState(null)
  // §430: cómo le va en tus listas con la regla guardada («Mejores combinaciones»), para decirlo junto a la versión. undefined: no se sabe.
  const [enListas, setEnListas] = useState(undefined)
  useEffect(() => {
    if (!fila?.id || !hayConfigSupabase()) return
    let vivo = true
    leerCombinaciones(ctxConSesion()).then(x => { if (vivo) setEnListas(resumenDe(Object.values(x), fila)) }).catch(() => {})
    return () => { vivo = false }
  }, [fila?.id])
  const [preguntaTesis, setPreguntaTesis] = useState(null)   // §63: la ventana de cambios sin guardar al ir a una tesis: { seguir, fallo }

  const filtro = leeFiltro(def), compra = leeCompra(def), venta = leeVenta(def), prot = leeProteccion(def)
  const modoC = compra.modo || modoCompraUI, modoV = venta.modo || modoVentaUI
  const esquema = useMemo(() => { try { return esquemaDe(def) } catch (_) { return null } }, [def])
  const valoresEf = useMemo(() => { try { return valoresDe(def, valores) } catch (_) { return {} } }, [def, valores])
  const clasico = opcionesClasico(def, valoresEf)
  const errFiltro = filtro.filas.map(f => erroresFila(f, valoresEf, esquema, f.quien))
  const errCompra = compra.filas.map(f => erroresFila(f, valoresEf, esquema)), errVenta = venta.filas.map(f => erroresFila(f, valoresEf, esquema))
  const errProt = erroresProteccion(prot, def, valoresEf)
  // V9.1067: el estado de enlace de cada uso y su botón.
  const enl = useMemo(() => { try { return estadoEnlaces(def, valoresEf, sueltos) } catch (_) { return {} } }, [def, valoresEf, sueltos])
  const boton = (id) => <BotonEnlace estado={enl[id]} onClick={() => tocaEnlace(id, enl[id])}/>
  const orden = leeOrden(def), errCancelar = orden.cancelar ? erroresFila(orden.cancelar, valoresEf, esquema) : {}
  const ordenV = leeOrdenVenta(def), conVentas = !venta.ok || venta.filas.length > 0, errCancelarV = ordenV.cancelar && conVentas ? erroresFila(ordenV.cancelar, valoresEf, esquema) : {}   // §470
  const velasOrdenEf = typeof orden.velas === 'string' && orden.velas.startsWith('$') ? valoresEf[orden.velas.slice(1)] : orden.velas   // §375
  const errVelasOrden = orden.modo === 'maximo' || orden.modo === 'ruptura' ? (v => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 250 ? null : 'El número de velas tiene que ser un número entero de 1 a 250 (por ejemplo, 1).')(typeof orden.velas === 'string' && orden.velas.startsWith('$') ? valoresEf[orden.velas.slice(1)] : orden.velas) : null
  const validacion = useMemo(() => { try { return validaDefinicion(def, valores) } catch (e) { return [`La definición no se puede leer: ${e.message}`] } }, [def, valores])
  // V9.1059: los números de la orden en el último máximo de swing (velas a la izquierda y a la derecha, de 1 a 20).
  const numOrden = (x) => typeof x === 'string' && x.startsWith('$') ? valoresEf[x.slice(1)] : x
  const errSwing = (x) => (v => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 20 ? null : 'Las velas del swing tienen que ser un número entero de 1 a 20 (por ejemplo, 2).')(numOrden(x))
  // V9.1076: y los de la orden en la línea de tendencia bajista (más las velas donde busca máximos, de 10 a 1000).
  const errVelasLinea = (x) => (v => typeof v === 'number' && Number.isInteger(v) && v >= 10 && v <= 1000 ? null : 'Las velas donde buscar máximos tienen que ser un número entero de 10 a 1000 (por ejemplo, 120).')(numOrden(x))
  const errSwingOrden = orden.modo === 'swing' ? { izquierda: errSwing(orden.izquierda), derecha: errSwing(orden.derecha) } : orden.modo === 'lineaBajista' ? { izquierda: errSwing(orden.izquierda), derecha: errSwing(orden.derecha), velas: errVelasLinea(orden.velas) } : {}
  // V9.1055: con la orden en el nivel de ruptura (V9.1059: o en el último máximo de swing), las filas de compra son opcionales.
  const sinCompra = orden.modo === 'ruptura' || orden.modo === 'swing' || orden.modo === 'supertrend' || orden.modo === 'lineaBajista' ? false : !def.entrada?.senal || (compra.ok && !compra.filas.length), sinSalida = !(def.stops || []).length && !(def.salidas || []).length
  const errNombre = !est.nombre.trim() ? 'Ponle un nombre a la estrategia (por ejemplo, «Retrocesos con RSI»).' : null
  const n = (xs) => xs.reduce((a, e) => a + Object.keys(e).length, 0)
  const nFiltro = n(errFiltro), nCompra = n(errCompra) + (sinCompra ? 1 : 0), nVenta = n(errVenta), nOrdenV = n([errCancelarV]), nProt = cuentaErroresProteccion(errProt) + (sinSalida ? 1 : 0), nOrden = n([errCancelar]) + (errVelasOrden ? 1 : 0) + Object.values(errSwingOrden).filter(Boolean).length + (faltaPatronOrden(def) ? 1 : 0)
  // Lo que la validación de siempre ve y las tarjetas no explican (una opción del Editor clásico): cuenta como error de allí.
  const errClasico = nFiltro + nCompra + nVenta + nProt + nOrden + nOrdenV ? [] : validacion
  const zonas = [['«Solo opero cuando…»', nFiltro], ['«Compro cuando…»', nCompra], ['«Vendo cuando…»', nVenta], ['«Cómo compro»', nOrden], ['«Cómo vendo»', nOrdenV], ['«Protección»', nProt], ['lo que las tarjetas no enseñan', errClasico.length], ['el nombre', errNombre ? 1 : 0]].filter(([, k]) => k)
  const nErrores = zonas.reduce((a, [, k]) => a + k, 0)
  const hayErrores = nErrores > 0 || validacion.length > 0
  const malos = (es) => es.map(e => Object.fromEntries(Object.keys(e).map(k => [k, true])))
  const regla = fraseRegla({ def, filtro, compra: { ...compra, modo: modoC }, venta: { ...venta, modo: modoV }, prot, valores: valoresEf, malosFiltro: malos(errFiltro), malosCompra: malos(errCompra), malosVenta: malos(errVenta),
    malosProt: { ...errProt, stops: malos(errProt.stops) }, malosCancelar: malos([errCancelar])[0], malosCancelarVenta: malos([errCancelarV])[0], ...frasesClasico(def, valoresEf, compra, filtro) })
  const datos = useMemo(() => { try { return datosSuficientes(def, valoresEf, intervalo, PERIODOS_DEFECTO[0].desde) } catch (_) { return null } }, [def, valoresEf, intervalo])
  // V9.1069: las filas que, con esta forma de comprar, nunca (o casi nunca) dejan comprar: junto a la fila y en «Comprobación».
  const imposibles = useMemo(() => { try { return combinacionesImposibles(def, valoresEf) } catch (_) { return [] } }, [def, valoresEf])
  const imposible = (tarjeta, k) => imposibles.find(x => x.tarjeta === tarjeta && x.k === k) || null

  const plan = planGuardado({ fila, est, orig: orig.current })
  const version = partesNombre(fila?.name).version
  // V9.1073: la barra de arriba. conPrueba: las tarjetas con las casillas de prueba (lo que guardaría «Guardar en la estrategia»).
  const conPrueba = useMemo(() => { try { return conCasillas(est, cambiosPrueba, opcionesCasillas(est.def, valoresEf, sueltos)) } catch (_) { return est } }, [est, cambiosPrueba, valoresEf, sueltos])
  const errConPrueba = useMemo(() => { try { return validaDefinicion(conPrueba.def, conPrueba.valores) } catch (e) { return [e.message] } }, [conPrueba])
  const cambiado = hayCambios(orig.current, conPrueba), nueva = !fila?.id
  const cambiosBarra = useMemo(() => cambiado ? listaCambios(orig.current, conPrueba) : [], [cambiado, conPrueba])
  const puedeGuardarBarra = (cambiado || nueva) && !hayErrores && !errConPrueba.length && !guardando
  const estado = fila?.copiaDe ? `Copia de «${fila.copiaDe}». La original no cambia.`
    : !fila?.id ? 'Estrategia nueva · todavía sin guardar'
    : `Versión ${version}${enListas === undefined ? '' : ` · ${enListas ? enListas.texto : 'sin validar todavía'}`}`
  const indiceActual = filtro.filas.find(f => f.quien !== 'valor')?.quien

  // ── Cambios desde las tarjetas ──
  const cambiaFiltro = (filas) => setDef(d => escribeFiltro(d, filas))
  const cambiaCompra = (filas, modo = modoC) => setDef(d => escribeCompra(d, filas, modo))
  const cambiaVenta = (filas, modo = modoV) => setDef(d => escribeVenta(d, filas, modo))
  // Con «+», al final de la tarjeta; arrastrando, en la posición pos.
  const anade = (id, donde, pos = null) => {
    const f = filaNueva(id), mete = (xs, x) => pos == null ? [...xs, x] : [...xs.slice(0, pos), x, ...xs.slice(pos)]
    if (donde === 'filtro') cambiaFiltro(mete(filtro.filas, { ...f, quien: soloDelValor(id) ? 'valor' : (indiceActual || 'QQQ') }))
    else if (donde === 'compra') cambiaCompra(mete(compra.filas, f)); else cambiaVenta(mete(venta.filas, f))
    setAnadiendo(null)
  }
  // Ordenar: mover la fila k a la posición j de su tarjeta (o el stop k).
  const reordena = (t, k, j) => t === 'filtro' ? cambiaFiltro(mueve(filtro.filas, k, j)) : t === 'compra' ? cambiaCompra(mueve(compra.filas, k, j)) : t === 'venta' ? cambiaVenta(mueve(venta.filas, k, j)) : setDef(d => ({ ...d, stops: mueve(d.stops || [], k, j) }))
  const filasDe = (t) => t === 'filtro' ? filtro.filas : t === 'compra' ? compra.filas : t === 'venta' ? venta.filas : prot.stops
  const okTarjeta = { filtro: filtro.ok, compra: compra.ok, venta: venta.ok }
  const puedeSoltar = (t, a = arrastre) => !a ? false : a.tipo === 'cond' ? !!okTarjeta[t] : a.tipo === 'fila' ? a.tarjeta === t : t === 'proteccion'
  const acaba = () => { setArrastre(null); setDestino(null) }
  const suelta = (t, pos) => {
    const a = arrastre; acaba()
    if (!puedeSoltar(t, a)) return
    if (a.tipo === 'cond') anade(a.clave, t, pos)
    else reordena(t, a.k, pos > a.k ? pos - 1 : pos)
  }
  const soltarEn = (t) => !arrastre ? null : { puede: puedeSoltar(t),
    onDragOver: (e) => { if (!puedeSoltar(t)) return; e.preventDefault(); if (destino?.tarjeta !== t) setDestino({ tarjeta: t, pos: filasDe(t).length }) },
    onDrop: (e) => { e.preventDefault(); suelta(t, destino?.tarjeta === t ? destino.pos : filasDe(t).length) } }
  const sobre = (t, k) => ({ onDragOver: (e) => { if (!puedeSoltar(t)) return; e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(), pos = e.clientY < r.top + r.height / 2 ? k : k + 1; if (destino?.tarjeta !== t || destino.pos !== pos) setDestino({ tarjeta: t, pos }) },
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); suelta(t, destino?.tarjeta === t ? destino.pos : k) } })
  const marca = (t, pos, color) => arrastre && puedeSoltar(t) && destino?.tarjeta === t && destino.pos === pos ? <div data-marca-soltar style={{ height: 3, background: color, borderRadius: 2, margin: '6px 0 -4px' }}/> : null
  const asaDe = (t, k) => ({ onDragStart: (e) => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', `${t}:${k}`) } catch (_) {} setArrastre(t === 'proteccion' ? { tipo: 'stop', k } : { tipo: 'fila', tarjeta: t, k }) }, onDragEnd: acaba })
  const subeBaja = (t, k) => ({ onSubir: k > 0 ? () => reordena(t, k, k - 1) : null, onBajar: k < filasDe(t).length - 1 ? () => reordena(t, k, k + 1) : null })
  const avisoInd = avisoIndices(filtro.filas)
  // «De quién»: un índice cambia el de todas las filas del índice (el motor admite uno); «Este valor» la pasa a la señal.
  const cambiaQuien = (k, q) => cambiaFiltro(q === 'valor' ? filtro.filas.map((x, j) => j === k ? { ...x, quien: 'valor' } : x) : cambiaIndice(filtro.filas.map((x, j) => j === k ? { ...x, quien: q } : x), q))
  const otroModo = (m) => m === 'todas' ? 'alguna' : 'todas'
  const cambiaModoCompra = () => { const m = otroModo(modoC); setModoCompraUI(m); if (compra.filas.length > 1) cambiaCompra(compra.filas, m) }
  const cambiaModoVenta = () => { const m = otroModo(modoV); setModoVentaUI(m); if (venta.filas.length > 1) cambiaVenta(venta.filas, m) }

  // Guardar un plan (el de la pantalla o el de «Guardar estos valores en la estrategia»): lo mismo que el editor de siempre.
  const guardada = useRef(null)
  const guardaPlan = async (pl, info = {}, alFallar = setMsg) => {
    setGuardando(true)
    try {
      const res = await apiFetch('/api/strategies', { method: pl.metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pl.cuerpo) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.errores ? j.errores.join(' ') : (j.error || `HTTP ${res.status}`))
      guardada.current = { ...pl.cuerpo, ...j, id: j?.id || pl.cuerpo.id }   // §72: tras «Guardar», los pasos de arriba siguen con esta
      onGuardada?.(guardada.current, { ...info })
      setGuardando(false)
      return true
    } catch (e) { alFallar(`No se pudo guardar: ${e.message}`) }
    setGuardando(false)
    return false
  }
  const guarda = async () => {
    if (hayErrores || guardando) return
    setMsg(null)
    if (plan.metodo === 'ninguno') { onGuardada?.({ ...fila }, { sinCambios: true }); return }
    await guardaPlan(plan)
  }
  // «Guardar en la estrategia» (V9.1054; V9.1073: en la barra de arriba): las tarjetas con las casillas de prueba pasan a la
  // estrategia y se sigue en la misma pestaña, con la
  // estrategia guardada.
  const guardaValores = async () => {
    if (guardando) return false
    setMsgValores(null)
    const est2 = conPrueba   // V9.1067: con los enlazados
    let errs = []; try { errs = validaDefinicion(est2.def, est2.valores) } catch (e) { errs = [e.message] }
    if (errs.length || errNombre) { setMsgValores(`No se puede guardar: ${errNombre || errs[0]}`); return false }
    const plan2 = planGuardado({ fila, est: est2, orig: orig.current })
    if (plan2.metodo === 'ninguno') { volverGuardados(); return true }
    return guardaPlan(plan2, { quedarse: true, pestana }, setMsgValores)
  }
  // «Volver a los guardados» (V9.1073): la estrategia exactamente como está guardada: sin los cambios de las tarjetas ni las casillas.
  const volverGuardados = () => {
    setEst(estadoDe(fila)); setCambiosPrueba({}); setSueltos(new Set()); setMsgValores(null); setMsg(null)
    setModoCompraUI(leeCompra(orig.current.def).modo || 'todas'); setModoVentaUI(leeVenta(orig.current.def).modo || 'alguna')
  }
  // §63: ir a una tesis con cambios sin guardar: la misma ventana que en el paso 3. §72: también con la ruta de arriba, los pasos, el menú, el
  // logo y «Salir» (salida: un ref; la página pregunta por él antes de salir del Builder, como en el paso 3).
  const guardiaTesis = (seguir) => { if (cambiado) { setMsgValores(null); setPreguntaTesis({ seguir }) } else seguir() }
  useEffect(() => { if (salida) salida.current = (seguir) => { if (!cambiado) return false; setMsgValores(null); setPreguntaTesis({ seguir }); return true } })
  useEffect(() => () => { if (salida) salida.current = null }, [])
  const respondeTesis = async (que) => {
    const d = preguntaTesis
    if (que === 'cancelar') { setPreguntaTesis(null); return }
    const r = await respondeSalida(que, { guardar: guardaValores, descartar: volverGuardados, seguir: d.seguir })
    setPreguntaTesis(r === 'fallo' ? { ...d, fallo: true } : null)
  }



  const busqueda = buscaCatalogo(buscar), grupos = busqueda.grupos
  const enlaceModo = (modo, onClick) => <>{modo === 'todas' ? 'se cumplen todas' : 'basta con una'} · <button style={{ ...S.enlace, fontSize: 13 }} onClick={onClick}>cambiar a «{modo === 'todas' ? 'al menos una' : 'todas'}»</button></>
  const vacia = (t) => <div style={{ ...S.apagado, marginTop: 4 }}>{t}</div>
  const errorTarjeta = (t) => <div data-error-tarjeta style={{ color: ROJO, fontSize: 13, marginTop: 8 }}>{t}</div>
  const linea = { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }
  const caja = (clave, titulo, cuerpo, error) => (
    <div data-proteccion={clave} style={{ flex: '1 1 220px', border: `1px solid ${error ? ROJO : B.borde}`, borderRadius: B.radioBoton, padding: 10, background: B.fondo }}>
      <div style={{ fontWeight: 600, color: B.titulo, marginBottom: 4 }}>{titulo}</div>
      {cuerpo}
      {error && <div data-error-proteccion style={{ color: ROJO, fontSize: 13, marginTop: 6 }}>{error}</div>}
    </div>
  )
  const numStop = (k, s, ruta) => { const [, que, , ] = camposStop(s).find(([r]) => r.join('.') === ruta.join('.')) || []; return <Numero valor={numeroStop(s, ruta, valoresEf)} error={errProt.stops[k]?.[ruta.join('.')]} etiqueta={que} onCambia={v => numeroEn(ruta.reduce((x, c) => x?.[c], s), v, d => ponNumeroStop(d, k, ruta, v))}/> }
  const cuerpoStop = (s, k) => {
    if (s.tipo === 'porcentaje') return <>Vender si baja un {numStop(k, s, ['pct'])} % bajo la compra</>
    if (s.tipo === 'patron') return <>En el stop del patrón de «Compro cuando…» (el suelo de la caja o del asa, el mínimo de la bandera o de la vela de la señal); no se mueve</>   // §403
    if (s.tipo === 'minimoVelas') return <>En el mínimo de las últimas {numStop(k, s, ['n'])} velas</>
    if (s.tipo === 'atr') return <>{numStop(k, s, ['k'])} veces el ATR de {numStop(k, s, ['periodo'])} velas bajo la compra</>
    if (s.tipo === 'atrCompra') return <>Stop a {numStop(k, s, ['k'])} × ATR ({numStop(k, s, ['periodo'])}) por debajo del precio de compra, con el ATR de la vela anterior a la compra; no se mueve<Ayuda texto={PIEZAS.find(p => p.id === 'atrCompra').explicacion} etiqueta="Stop fijo por ATR"/></>
    if (s.tipo === 'atrMaximo') return <>Stop a {numStop(k, s, ['k'])} × ATR ({numStop(k, s, ['periodo'])}) por debajo del <select data-atr-desde="" style={mini} aria-label="Desde dónde" value={s.desde === 'close' ? 'close' : 'high'} onChange={e => setDef(d => ponDesdeAtr(d, k, e.target.value))}><option value="high">máximo</option><option value="close">cierre más alto</option></select> desde la compra; solo sube<Ayuda texto={PIEZAS.find(p => p.id === 'atrMaximo').explicacion} etiqueta="Stop que sube k ATR bajo el máximo"/></>   // §301
    if (s.tipo === 'minimoMovil') return <>Stop en el mínimo de las {numStop(k, s, ['n'])} velas anteriores; se recalcula en cada vela y solo sube<Ayuda texto={PIEZAS.find(p => p.id === 'minimoMovil').explicacion} etiqueta="Stop en el mínimo de N velas, que sube"/></>
    if (s.tipo === 'swingMinimo') return <>Stop bajo el último mínimo de swing confirmado ({numStop(k, s, ['izquierda'])} velas a la izquierda, {numStop(k, s, ['derecha'])} a la derecha); se recalcula en cada vela y solo sube<Ayuda texto={PIEZAS.find(p => p.id === 'swingMinimo').explicacion} etiqueta="Stop bajo el último mínimo de swing confirmado"/></>
    if (s.tipo === 'supertrend') return <>Stop en la línea del SuperTrend ({numStop(k, s, ['periodo'])} velas del ATR, multiplicador {numStop(k, s, ['k'])}); se recalcula en cada vela y solo sube<Ayuda texto={PIEZAS.find(p => p.id === 'supertrend').explicacion} etiqueta="Stop en la línea del SuperTrend"/></>   // V9.1064
    if (s.tipo === 'emaMinimo') return <>En el mínimo de cada vela que cierra bajo su EMA ({numStop(k, s, ['periodo'])}); se mira desde la vela siguiente y solo sube<Ayuda texto={PIEZAS.find(p => p.id === 'emaMinimo').explicacion} etiqueta="Stop en el mínimo de la vela que cierra bajo la EMA"/></>   // V9.1076
    // §291: las casillas de la 1 V50 (el más bajo entre el mínimo y su EMA; se quita cuando el stop que sube lo supera).
    if (s.tipo === 'nivel') {
      const ema = emaDelNivel(s), hayTrailing = trailingDe(def) != null && leeModoStops(def) !== 'masAlto'
      return <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span>En el mínimo de la vela de la señal</span>
        <label data-ema-nivel style={{ ...etiquetaCampo, fontWeight: 400, gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={ema != null} onChange={e => setDef(d => ponEmaNivel(d, k, e.target.checked ? 10 : null))}/>o en su EMA{ema != null && <> ({numStop(k, s, ['de', 0, 'media', 'periodo'])})</>}, si está más abajo<Ayuda texto={AYUDA_EMA_NIVEL} etiqueta="o en su EMA"/></label>
        {(hayTrailing || s.retiraSiSupera) && <label data-retira style={{ ...etiquetaCampo, fontWeight: 400, gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!s.retiraSiSupera} onChange={e => setDef(d => ponRetira(d, k, e.target.checked))}/>se quita cuando el stop que sube lo supera<Ayuda texto={AYUDA_RETIRA} etiqueta="Se quita cuando el stop que sube lo supera"/></label>}
      </span>
    }
    if (s.tipo === 'trailing') return <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>{cuerpoTrailing(s, k)}</span>
      <label data-sin-perdidas style={{ ...etiquetaCampo, fontWeight: 400, gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!s.soloSobreEntrada} onChange={e => setDef(d => ponSinPerdidas(d, k, e.target.checked))}/>solo si queda por encima del precio de compra<Ayuda texto={AYUDA_SIN_PERDIDAS} etiqueta="Solo por encima del precio de compra"/></label>
    </span>
    return cuerpoTrailing(s, k)
  }
  const ultimas = (s) => String(numeroStop(s, ['nivel', 'velas'], valoresEf)) === '1' ? ['la última', 'vela'] : ['las últimas', 'velas']   // §494
  const cuerpoTrailing = (s, k) => {
    // §298 (P1): «cada vez que pasa esta condición» con la fila del creador (el catálogo entero; × vuelve a «cierra bajo su media»).
    if (!trailingClasico(s) || trailLibre[s.id]) {
      const f = condTrailing(s) || TRAILING_CLASICO
      return <span data-trailing-cond="" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span>Cada vez que pasa esto (al cierre), sube al mínimo de {ultimas(s)[0]} {numStop(k, s, ['nivel', 'velas'])} {ultimas(s)[1]}:</span>
        <Fila f={f} errores={erroresFila(f, valoresEf, esquema)} valores={valoresEf} tarjeta="stop" color={NARANJA} enVarias intervalo={intervalo} onValor={ponValor}
          onCambia={g => setDef(d => ponCondTrailing(d, k, g))} onQuita={() => { setTrailLibre(x => ({ ...x, [s.id]: false })); setDef(d => ponCondTrailing(d, k, TRAILING_CLASICO)) }}/>
      </span>
    }
    return <>Cuando una vela cierra bajo su <select style={mini} aria-label="Tipo de la media del stop" value={s.si.p.tipo} onChange={e => setDef(d => ponNumeroStop(d, k, ['si', 'p', 'tipo'], e.target.value))}><option value="SMA">SMA</option><option value="EMA">EMA</option></select> ({numStop(k, s, ['si', 'p', 'periodo'])}), sube al mínimo de {ultimas(s)[0]} {numStop(k, s, ['nivel', 'velas'])} {ultimas(s)[1]} <button data-trailing-otra="" style={{ ...S.enlace, fontSize: 12 }} title="Que suba cada vez que pase otra condición del catálogo (un cruce de medias, el RSI, una vela roja…)" onClick={() => setTrailLibre(x => ({ ...x, [s.id]: true }))}>✎ con otra condición</button></>
  }
  const primerStop = prot.stops[0]?.s, objetivoValor = val(prot.objetivo.valor, valoresEf)
  const calculoObjetivo = primerStop?.tipo === 'porcentaje' && typeof val(primerStop.pct, valoresEf) === 'number' && typeof objetivoValor === 'number'
    ? `Con el stop al ${aTexto(val(primerStop.pct, valoresEf))} %, vende al subir un ${aTexto(Math.round(val(primerStop.pct, valoresEf) * objetivoValor * 100) / 100)} %.`
    : 'Vende al subir esas veces la distancia entre el precio de compra y el primer stop.'
  const tiempoN = val(prot.tiempo.valor, valoresEf)

  return (
    <div style={S.pagina}>
      {/* §45 y §54: la cabecera B; el paso 2 («Validar») abre la estrategia GUARDADA (una nueva, al guardarla). */}
      <CabeceraPasos actual={1} estrategia={est.nombre.trim() || null} onVolver={(donde) => guardiaTesis(() => onVolver?.(donde))} enlace={enlaceTesis?.('estrategia', fila?.id, guardiaTesis)} onPaso={onPaso2 ? (n) => guardiaTesis(() => { const f = guardada.current || fila; if (n === 2 && f?.id) onPaso2(f) }) : null}
        desactivados={nueva ? { 2: 'Guárdala primero: se valida la estrategia tal como está guardada' } : {}}
        onUsar={onPaso3 ? (destino) => guardiaTesis(() => { const f = guardada.current || fila; if (f?.id) onPaso3(f, destino) }) : null}
        usarMotivo={!onPaso3 ? null : nueva ? 'Guárdala primero: el plan usa la estrategia tal como está guardada' : null}/>
      {/* V9.1073: la fila del título, fija arriba al desplazarse (con la barra de los cambios). */}
      <div data-fila-titulo style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 20, background: B.fondo, padding: '6px 0' }}>
        {/* §139: el título ES el nombre (se escribe encima); al lado, las velas y la versión. Ya no hay «Paso 1 · Crear la estrategia» ni caja del nombre. */}
        <span data-titulo-nombre style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
          <input id="nombre-estrategia" aria-label="Nombre de la estrategia" placeholder="Nombre de la estrategia" title="Pulsa para cambiar el nombre" value={est.nombre} size={Math.min(44, Math.max(14, est.nombre.length + 1))} onChange={e => setEst(x => ({ ...x, nombre: e.target.value }))}
            style={{ fontFamily: B.letra, fontSize: 22, fontWeight: 700, color: B.titulo, background: 'transparent', border: 'none', borderBottom: `1px dashed ${errNombre ? ROJO : B.borde}`, borderRadius: 0, padding: '0 2px', minWidth: 0, maxWidth: '100%', outline: 'none' }}/>
          <span aria-hidden="true" title="Pulsa el nombre para cambiarlo" style={{ color: B.apagado, fontSize: 15 }}>✎</span>
        </span>
        {/* §398: las velas POR DEFECTO con la misma fila del gráfico (15m 1h 4h D W M) + «Sin velas por defecto» (params.sinVelas: calcula en diarias). */}
        <span title="Las velas POR DEFECTO de la estrategia: en toda la app se calcula con ellas salvo que allí elijas otras (la fila de velas lo marca con ★). 15m, 1h, 4h y M llegarán más adelante.">
          <SelectorVelasDefecto valor={valores.sinVelas === true ? null : intervalo}
            onCambia={v => setEst(x => { const { sinVelas: _s, ...resto } = x.valores; return { ...x, valores: v ? { ...resto, intervalo: v } : { ...resto, intervalo: 'diario', sinVelas: true } } })}/>
        </span>
        {intervalo === 'semanal' && valores.sinVelas !== true && patronesDeRegla(def).length > 0 && <span data-aviso-patrones-semanal style={{ color: AMARILLO, fontSize: 12.5 }} title="Los patrones del catálogo («Rupturas») tienen sus números pensados para velas diarias (p. ej. «cerca del máximo de 52 semanas» son 252 velas). Con velas semanales se miran sobre semanas: 252 velas serían casi 5 años. Funciona, pero no es el mismo patrón.">⚠ {patronesDeRegla(def).join(', ')}: pensado para velas diarias</span>}
        <span data-estado style={{ ...S.secundario, fontSize: 13 }}>{estado}</span>
        {errNombre && <span data-error-nombre style={{ color: ROJO, fontSize: 13 }}>{errNombre}</span>}
        <span data-barra-cambios={cambiado ? 'cambios' : nueva ? 'nueva' : 'sin-cambios'} style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <span data-estado-barra title={cambiosBarra.join(' · ') || undefined} style={{ fontSize: 13, maxWidth: 560, color: cambiado || nueva ? AMARILLO : C.verde }}>
            {cambiado ? <>● Probando cambios sin guardar: {resumenCambios(cambiosBarra)}</> : nueva ? '● Estrategia nueva: todavía sin guardar' : '✓ Sin cambios: ves la estrategia guardada'}
          </span>
          {msgValores && <span data-error-barra style={{ color: ROJO, fontSize: 13 }}>{msgValores}</span>}

          <button data-boton="volver" style={cambiado && !guardando ? S.boton : S.botonDesactivado} disabled={!cambiado || guardando} onClick={volverGuardados}
            title="Deshace los cambios de las tarjetas y de las casillas de prueba: la estrategia queda como está guardada">Descartar cambios</button>
          <button data-boton="guardar-valores" style={puedeGuardarBarra ? S.botonVerde : S.botonDesactivado} disabled={!puedeGuardarBarra} onClick={guardaValores}
            title={hayErrores || errConPrueba.length ? 'La regla tiene errores: corrígelos para guardar' : 'Guarda las tarjetas y las casillas de prueba en la estrategia; sigues en esta pestaña'}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </span>
      </div>
      {/* V9.1054: tres pestañas. «Tarjetas» es el editor; las otras dos dibujan la regla de la pantalla (con sus cambios sin guardar) y,
          si tiene errores, lo dicen y no dibujan. */}
      <div role="tablist" aria-label="Paso 1" data-pestanas style={{ display: 'flex', gap: 4, marginBottom: 14, borderBottom: `1px solid ${B.borde}`, flexWrap: 'wrap' }}>
        {[['tarjetas', 'Tarjetas'], ['senales', 'Señales en el gráfico'], ['dibujo', 'Dibujo de la regla']].map(([k, t]) => (
          <button key={k} role="tab" data-pestana={k} aria-selected={pestana === k} onClick={() => setPestana(k)} style={{ fontFamily: B.letra, fontSize: 15, minHeight: 44, padding: '0 18px', cursor: 'pointer', background: 'transparent', border: 'none',
            borderBottom: `3px solid ${pestana === k ? AZUL : 'transparent'}`, color: pestana === k ? B.titulo : B.secundario, fontWeight: pestana === k ? 700 : 400 }}>{t}{k !== 'tarjetas' && hayErrores ? ' ⚠' : ''}</button>
        ))}
      </div>
      {pestana === 'senales' && <ProteccionPanel nombre="Señales en el gráfico"><BuilderSenales entrada={entradaBuilder} sueltos={sueltos} def={def} valores={valoresEf} guardado={orig.current} intervalo={intervalo} error={hayErrores ? 'La regla tiene errores: corrígelos en «Tarjetas» (lo que está en rojo) para ver las señales y las cifras.' : null}
        cambios={cambiosPrueba} onCambios={setCambiosPrueba} cargaSimbolos={cargaSimbolos} cargaVelas={cargaVelas} comisiones={comisiones} {...(senalesInicial || {})}/></ProteccionPanel>}
      {pestana === 'dibujo' && <ProteccionPanel nombre="Dibujo de la regla"><div data-pestana-dibujo style={{ ...S.tarjeta }}><div style={S.cuerpo}>
        <BuilderDibujo def={def} valores={valoresEf} error={hayErrores ? 'La regla tiene errores: corrígelos en «Tarjetas» (lo que está en rojo) para ver el dibujo.' : null} {...(dibujoInicial || {})}/>
      </div></div></ProteccionPanel>}
      {pestana === 'tarjetas' && <>
      {clasico.length > 0 && (
        <div data-aviso="clasico" style={{ border: `1px solid ${AMARILLO}`, borderRadius: B.radioBoton, padding: 12, marginBottom: 14 }}>
          <div style={{ color: AMARILLO, fontWeight: 600 }}>Esta estrategia usa opciones que las tarjetas no pueden enseñar ni cambiar:</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: B.texto }}>{clasico.map(t => <li key={t}>{t}</li>)}</ul>
          <div style={{ ...S.secundario, marginTop: 6 }}>Siguen contando en los cálculos y al guardar se conservan tal cual.</div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* ── Izquierda: el catálogo ── */}
        <div data-columna="catalogo" style={{ flex: '1 1 230px', maxWidth: 320, minWidth: 0 }}>
          <div style={{ ...S.tarjeta }}>
            <div style={S.cabeceraTarjeta}>Catálogo de condiciones</div>
            <div style={{ padding: 12 }}>
              <ConLimpiar valor={buscar} onLimpia={() => setBuscar('')} bloque><input aria-label="Buscar condiciones" placeholder="Buscar: caída, media, volumen…" value={buscar} onChange={e => setBuscar(e.target.value)} data-buscar="catalogo" style={{ ...entrada, width: '100%', boxSizing: 'border-box' }}/></ConLimpiar>
              {!grupos.length && !busqueda.explicacion.length && <div style={{ ...S.apagado, marginTop: 8 }}>Nada coincide con «{buscar}».</div>}
              {buscar.trim() && !grupos.length && busqueda.explicacion.length > 0 && <div style={{ ...S.apagado, marginTop: 8 }}>Ninguna lo tiene en el nombre.</div>}
              {grupos.map(g => {
                const abierto = buscar.trim() ? true : !!abiertos[g.id], total = GRUPOS.find(x => x.id === g.id)?.conds.length ?? g.conds.length
                return (
                  <div key={g.id} data-grupo={g.id} data-abierto={abierto ? 'si' : 'no'} style={{ marginTop: 10 }}>
                    <button aria-expanded={abierto} onClick={() => setAbiertos(a => ({ ...a, [g.id]: !abierto }))} style={{ ...S.enlace, color: B.titulo, fontWeight: 600, width: '100%', display: 'flex' }}>
                      <span style={{ width: 16 }}>{abierto ? '▾' : '▸'}</span><span style={{ flex: 1 }}>{g.titulo}</span><span style={S.apagado}>{total}</span>
                    </button>
                    {abierto && g.conds.map(id => (
                      <div key={id} data-cond={id} draggable onDragStart={e => { e.dataTransfer.effectAllowed = 'copy'; try { e.dataTransfer.setData('text/plain', id) } catch (_) {} setAnadiendo(null); setArrastre({ tipo: 'cond', clave: id }) }} onDragEnd={acaba}
                        title="Arrastra a una tarjeta, o pulsa «+»" style={{ padding: '6px 0 6px 16px', borderBottom: `1px solid ${B.borde}`, cursor: 'grab' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ flex: 1 }}>{nombreCond(id)}<Ayuda texto={explicacionCond(id)} etiqueta={nombreCond(id)}/></span>
                          <button style={{ ...S.boton, padding: '0 9px', fontWeight: 700 }} aria-label={`Añadir «${nombreCond(id)}»`} onClick={() => setAnadiendo(anadiendo === id ? null : id)}>+</button>
                        </div>
                        {anadiendo === id && (
                          <div data-pregunta ref={cajaAnadir} style={{ marginTop: 6 }}>
                            <div style={S.secundario}>¿Añadir a Solo opero cuando, a Compro o a Vendo?</div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                              <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: MORADO, opacity: filtro.ok ? 1 : 0.5 }} disabled={!filtro.ok} onClick={() => anade(id, 'filtro')}>Solo opero cuando</button>
                              <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: AZUL, opacity: compra.ok ? 1 : 0.5 }} disabled={!compra.ok} onClick={() => anade(id, 'compra')}>Compro</button>
                              <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: NARANJA, opacity: venta.ok ? 1 : 0.5 }} disabled={!venta.ok} onClick={() => anade(id, 'venta')}>Vendo</button>
                              <button style={{ ...S.enlace, fontSize: 13, color: B.secundario, marginLeft: 4 }} onClick={() => setAnadiendo(null)}>Cancelar</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              })}
              {buscar.trim() && busqueda.explicacion.length > 0 && (
                <div data-busqueda="explicacion" style={{ marginTop: 14 }}>
                  <div style={{ fontWeight: 600, color: B.titulo }}>Lo mencionan en su explicación</div>
                  {busqueda.explicacion.map(x => (
                    <div key={x.clave} data-cond-explicacion={x.clave} draggable onDragStart={e => { e.dataTransfer.effectAllowed = 'copy'; try { e.dataTransfer.setData('text/plain', x.clave) } catch (_) {} setArrastre({ tipo: 'cond', clave: x.clave }) }} onDragEnd={acaba}
                      style={{ padding: '6px 0 6px 16px', borderBottom: `1px solid ${B.borde}`, cursor: 'grab' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: 1 }}>{nombreCond(x.clave)}</span>
                        <button style={{ ...S.boton, padding: '0 9px', fontWeight: 700 }} aria-label={`Añadir «${nombreCond(x.clave)}»`} onClick={() => setAnadiendo(anadiendo === x.clave ? null : x.clave)}>+</button>
                      </div>
                      <div style={{ ...S.apagado, marginTop: 2 }}>{x.antes}<mark style={{ background: C.marca, color: B.titulo, borderRadius: 3, padding: '0 2px' }}>{x.palabra}</mark>{x.despues}</div>
                      {anadiendo === x.clave && (
                        <div data-pregunta ref={cajaAnadir} style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: MORADO, opacity: filtro.ok ? 1 : 0.5 }} disabled={!filtro.ok} onClick={() => anade(x.clave, 'filtro')}>Solo opero cuando</button>
                          <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: AZUL, opacity: compra.ok ? 1 : 0.5 }} disabled={!compra.ok} onClick={() => anade(x.clave, 'compra')}>Compro</button>
                          <button style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: NARANJA, opacity: venta.ok ? 1 : 0.5 }} disabled={!venta.ok} onClick={() => anade(x.clave, 'venta')}>Vendo</button>
                          <button style={{ ...S.enlace, fontSize: 13, color: B.secundario, marginLeft: 4 }} onClick={() => setAnadiendo(null)}>Cancelar</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Centro: las tarjetas ── */}
        <div data-columna="tarjetas" style={{ flex: '3 1 440px', minWidth: 0 }}>
          <Tarjeta titulo="Solo opero cuando…" color={MORADO} datos={{ 'data-tarjeta': 'filtro' }} soltar={soltarEn('filtro')} derecha={filtro.filas.length ? 'se cumplen todas' : 'opcional'}>
            {filtro.ok ? <>
              {filtro.filas.map((f, k) => <div key={k} {...(arrastre ? sobre('filtro', k) : {})}>{marca('filtro', k, MORADO)}<Fila enlace={boton(`filtro|${k}`)} f={f} errores={errFiltro[k]} valores={valoresEf} tarjeta="filtro" color={MORADO} quien={f.quien} onQuien={q => cambiaQuien(k, q)} menuAbierto={menuInicial?.tarjeta === 'filtro' && menuInicial.k === k} ayudaAbierta={ayudaInicial?.tarjeta === 'filtro' && ayudaInicial.k === k} intervalo={intervalo}
                asa={asaDe('filtro', k)} {...subeBaja('filtro', k)} avisoExtra={f.quien !== 'valor' ? avisoInd : null} avisoCombinacion={imposible('filtro', k)}
                onValor={ponValor} onCambia={g => cambiaFiltro(filtro.filas.map((x, j) => j === k ? { ...g, quien: x.quien } : x))} onQuita={() => cambiaFiltro(filtro.filas.filter((_, j) => j !== k))}/></div>)}
              {marca('filtro', filtro.filas.length, MORADO)}
              {!filtro.filas.length && vacia('Sin filtro: opera siempre que se cumpla «Compro cuando…». Añádelo desde el catálogo con «+» o arrastrándolo aquí.')}
              {filtro.filas.length > 1 && <div data-orden style={{ ...S.apagado, marginTop: 8 }}>{ORDEN_IGUAL}</div>}
            </> : <div style={{ color: AMARILLO }}>Este filtro se ve y se cambia en el Editor clásico.</div>}
            <div style={{ ...S.apagado, marginTop: 8 }}>{AYUDA_FILTRO}</div>
            <div data-como-filtrar-indice style={{ ...S.apagado, marginTop: 4 }}>{COMO_FILTRAR_INDICE}</div>
          </Tarjeta>

          <Tarjeta titulo="Compro cuando…" color={AZUL} datos={{ 'data-tarjeta': 'compra' }} soltar={soltarEn('compra')} derecha={compra.ok ? enlaceModo(modoC, cambiaModoCompra) : null}>
            {compra.ok ? <>
              {compra.filas.map((f, k) => <div key={k} {...(arrastre ? sobre('compra', k) : {})}>{marca('compra', k, AZUL)}<Fila enlace={boton(`compra|${k}`)} f={f} errores={errCompra[k]} valores={valoresEf} tarjeta="compra" color={AZUL} menuAbierto={menuInicial?.tarjeta === 'compra' && menuInicial.k === k} ayudaAbierta={ayudaInicial?.tarjeta === 'compra' && ayudaInicial.k === k} intervalo={intervalo}
                asa={asaDe('compra', k)} {...subeBaja('compra', k)} avisoCombinacion={imposible('compra', k)}
                onValor={ponValor} onCambia={g => cambiaCompra(compra.filas.map((x, j) => j === k ? g : x))} onQuita={() => cambiaCompra(compra.filas.filter((_, j) => j !== k))}/></div>)}
              {marca('compra', compra.filas.length, AZUL)}
              {!compra.filas.length && vacia(orden.modo === 'swing' ? 'Con la orden en el último máximo de swing («Cómo compro»), las condiciones de aquí son opcionales: sin ninguna, la orden está puesta en cada swing nuevo.' : orden.modo === 'lineaBajista' ? 'Con la orden en la línea de tendencia bajista («Cómo compro»), las condiciones de aquí son opcionales: sin ninguna, la orden está puesta en cada línea nueva.' : orden.modo === 'ruptura' ? 'Con la orden en el nivel de ruptura («Cómo compro»), las condiciones de aquí son opcionales: sin ninguna, la orden está puesta en cada vela.' : 'Añade condiciones desde el catálogo con «+» o arrastrándolas aquí.')}
              {compra.filas.length > 1 && <div data-orden style={{ ...S.apagado, marginTop: 8 }}>{ORDEN_IGUAL}</div>}
            </> : <div style={S.secundario}>{regla.partes.find(p => p.tipo === 'compra')?.texto} <span style={{ color: AMARILLO }}>Se cambia en el Editor clásico.</span></div>}
            {sinCompra && errorTarjeta('Falta la condición de compra: añade al menos una con «+» (por ejemplo, «Cierre frente a su media»).')}
          </Tarjeta>

          {/* §374: «Cómo compro» justo debajo de «Compro cuando…» (pedido por Sergi) */}
          <Tarjeta titulo="Cómo compro" datos={{ 'data-tarjeta': 'orden' }}>
            {orden.ok ? <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <select style={mini} aria-label="Cómo compro" value={orden.modo} onChange={e => setDef(d => ponModoOrden(d, e.target.value))}>
                  <option value="apertura">A la apertura de la vela siguiente a la señal (lo normal)</option>
                  <option value="maximo">Con una orden en el máximo de la vela de la señal</option>
                  <option value="ruptura">Orden en el nivel de ruptura: en cuanto supera el máximo de las N velas anteriores</option>
                  <option value="swing">Orden en el último máximo de swing: en cuanto supera el último máximo de swing confirmado</option>
                  <option value="supertrend">Orden en la línea del SuperTrend: en cuanto toca la línea roja de arriba</option>
                  <option value="lineaBajista">Orden en la línea de tendencia bajista: en cuanto supera la línea</option>
                  <option value="patron">En la entrada del patrón: el día en que rompe, a su nivel</option>
                </select>
                <Ayuda texto={AYUDA_OPCIONES_ORDEN} etiqueta="Opciones de «Cómo compro»"/>
                {boton('orden')}
              </div>
              {orden.modo === 'ruptura' && <div data-orden-ruptura style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={linea}>Compro en cuanto el máximo de una vela supera el máximo de las <Numero valor={typeof orden.velas === 'string' && orden.velas.startsWith('$') ? valoresEf[orden.velas.slice(1)] : orden.velas} error={errVelasOrden} etiqueta="Velas anteriores de la ruptura" onCambia={v => numeroEn(orden.velas, v, d => ponVelasOrden(d, v))}/> velas anteriores (sin contar esa vela).<Ayuda texto={PIEZAS.find(p => p.id === 'ruptura').explicacion} etiqueta="Orden en el nivel de ruptura"/></div>
                {errVelasOrden && <div style={{ color: ROJO, fontSize: 13 }}>{errVelasOrden}</div>}
                <div style={S.apagado}>Precio: ese nivel; si la vela abre ya por encima, a la apertura. Ejemplo: con 20, si el máximo de las 20 velas anteriores es 50 € y hoy llega a 50,40 €, compro a 50 €; si abre a 51 €, compro a 51 €.</div>
              </div>}
              {orden.modo === 'swing' && <div data-orden-swing style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={linea}>Compro en cuanto el máximo de una vela supera el último máximo de swing confirmado, con <Numero valor={numOrden(orden.izquierda)} error={errSwingOrden.izquierda} etiqueta="Velas a la izquierda del swing de la orden" onCambia={v => numeroEn(orden.izquierda, v, d => ponNivelOrden(d, 'izquierda', v))}/> velas a la izquierda y <Numero valor={numOrden(orden.derecha)} error={errSwingOrden.derecha} etiqueta="Velas a la derecha del swing de la orden" onCambia={v => numeroEn(orden.derecha, v, d => ponNivelOrden(d, 'derecha', v))}/> a la derecha.<Ayuda texto={PIEZAS.find(p => p.id === 'swing').explicacion} etiqueta="Orden en el último máximo de swing"/></div>
                {(errSwingOrden.izquierda || errSwingOrden.derecha) && <div style={{ color: ROJO, fontSize: 13 }}>{errSwingOrden.izquierda || errSwingOrden.derecha}</div>}
                <div style={S.apagado}>Precio: ese nivel; si la vela abre ya por encima, a la apertura. Cada máximo de swing se usa una vez: si el precio ya lo superó (con compra o sin ella), espera al siguiente.</div>
              </div>}
              {orden.modo === 'lineaBajista' && <div data-orden-linea style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>   {/* V9.1076 */}
                <div style={linea}>Compro en cuanto el máximo de una vela supera la línea de tendencia bajista: swing <Numero valor={numOrden(orden.izquierda)} error={errSwingOrden.izquierda} etiqueta="Velas a la izquierda del swing de la orden" onCambia={v => numeroEn(orden.izquierda, v, d => ponNivelOrden(d, 'izquierda', v))}/> / <Numero valor={numOrden(orden.derecha)} error={errSwingOrden.derecha} etiqueta="Velas a la derecha del swing de la orden" onCambia={v => numeroEn(orden.derecha, v, d => ponNivelOrden(d, 'derecha', v))}/>, máximos de las últimas <Numero valor={numOrden(orden.velas)} error={errSwingOrden.velas} etiqueta="Buscar máximos en las últimas N velas (orden)" onCambia={v => numeroEn(orden.velas, v, d => ponNivelOrden(d, 'velas', v))}/> velas; si el último máximo sube, <select style={mini} aria-label="Si el último máximo sube (orden)" value={orden.siSube || 'unir'} onChange={e => setDef(d => ponNivelOrden(d, 'siSube', e.target.value))}><option value="unir">unir con el anterior más alto</option><option value="invalidar">invalidar la línea</option></select>.<Ayuda texto={PIEZAS.find(p => p.id === 'lineaBajista').explicacion} etiqueta="Orden en la línea de tendencia bajista"/></div>
                {(errSwingOrden.izquierda || errSwingOrden.derecha || errSwingOrden.velas) && <div style={{ color: ROJO, fontSize: 13 }}>{errSwingOrden.izquierda || errSwingOrden.derecha || errSwingOrden.velas}</div>}
                <div style={S.apagado}>Precio: la línea en esa vela; si la vela abre ya por encima, a la apertura. Cada línea se usa una vez: si el precio ya la superó (con compra o sin ella), espera a la siguiente.</div>
              </div>}
              {orden.modo === 'patron' && <div data-orden-patron style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>   {/* §403 */}
                <div style={linea}>Compro el día en que rompe el patrón de «Compro cuando…», a su nivel, sin esperar al cierre.<Ayuda texto={AYUDA_ORDEN_PATRON} etiqueta="En la entrada del patrón"/></div>
                {faltaPatronOrden(def) && <div data-falta-patron style={{ color: ROJO, fontSize: 13 }}>{faltaPatronOrden(def)}</div>}
                <div style={S.apagado}>Precio: ese nivel; si la vela abre ya por encima, a la apertura. Las demás condiciones se miran al cierre del día anterior. El pivote episódico compra al cierre del día del hueco.</div>
              </div>}
              {orden.modo === 'supertrend' && <div data-orden-supertrend style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>   {/* V9.1067 */}
                <div style={linea}>Compro en cuanto el máximo de una vela toca la línea del SuperTrend (<Numero valor={numOrden(orden.periodo)} etiqueta="Velas del ATR del SuperTrend de la orden" onCambia={v => numeroEn(orden.periodo, v, d => ponNivelOrden(d, 'periodo', v))}/> velas del ATR, multiplicador <Numero valor={numOrden(orden.k)} etiqueta="Multiplicador del SuperTrend de la orden" onCambia={v => numeroEn(orden.k, v, d => ponNivelOrden(d, 'k', v))}/>) mientras está bajista.<Ayuda texto={AYUDA_ORDEN_ST} etiqueta="Orden en la línea del SuperTrend"/></div>
                <div style={S.apagado}>Precio: esa línea; si la vela abre ya por encima, a la apertura. Con el SuperTrend alcista (la línea verde, por debajo) no hay orden.</div>
              </div>}
              {orden.modo === 'maximo' && <div data-orden-maximo style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {/* §375: con 1 vela (todas las estrategias de Sergi) no hay casilla: la orden va en el máximo de la vela de la señal. Solo si una
                    estrategia guardada trae otro número, sale la casilla para verlo y cambiarlo. */}
                {velasOrdenEf !== 1 && <><div style={linea}>La orden va en el máximo de las últimas <Numero valor={typeof orden.velas === 'string' && orden.velas.startsWith('$') ? valoresEf[orden.velas.slice(1)] : orden.velas} error={errVelasOrden} etiqueta="Velas de la orden" onCambia={v => numeroEn(orden.velas, v, d => ponVelasOrden(d, v))}/> velas (1 = la vela de la señal).</div>
                {errVelasOrden && <div style={{ color: ROJO, fontSize: 13 }}>{errVelasOrden}</div>}</>}
                <div style={linea}>La orden va en el máximo de la vela de la señal y compra si el precio llega ahí. Cada vela que pasa sin comprar, la orden <select style={mini} aria-label="Si no llega" value={orden.ajuste} onChange={e => setDef(d => ponAjuste(d, e.target.value))}>{AJUSTES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Ayuda texto={AYUDA_ORDEN} etiqueta="Orden en el máximo de la vela de la señal"/></div>
                <div>
                  <label style={{ ...etiquetaCampo, fontWeight: 400, gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!orden.cancelar} onChange={e => setDef(d => ponCancelar(d, e.target.checked ? { cond: copia(CANCELAR_DEFECTO), env: null } : null))}/> Cancelar la orden si…</label>
                  {orden.cancelar && <Fila f={orden.cancelar} errores={errCancelar} valores={valoresEf} tarjeta="cancelar" color={AZUL} intervalo={intervalo} onValor={ponValor} onCambia={g => setDef(d => ponCancelar(d, g))} onQuita={() => setDef(d => ponCancelar(d, null))}/>}
                </div>
                <div style={S.apagado}>Ejemplo: la vela de la señal tiene máximo en 52 €: compro si en las velas siguientes llega a 52 €.</div>
              </div>}
            </> : <div style={{ color: AMARILLO }}>{fraseCompra(def, valoresEf)} Se cambia en el Editor clásico.</div>}
          </Tarjeta>

          <Tarjeta titulo="Vendo cuando…" color={NARANJA} datos={{ 'data-tarjeta': 'venta' }} soltar={soltarEn('venta')} derecha={venta.ok ? enlaceModo(modoV, cambiaModoVenta) : null}>
            {venta.ok ? <>
              {venta.filas.map((f, k) => <div key={k} {...(arrastre ? sobre('venta', k) : {})}>{marca('venta', k, NARANJA)}<Fila enlace={boton(`venta|${k}`)} f={f} errores={errVenta[k]} valores={valoresEf} tarjeta="venta" color={NARANJA} menuAbierto={menuInicial?.tarjeta === 'venta' && menuInicial.k === k} ayudaAbierta={ayudaInicial?.tarjeta === 'venta' && ayudaInicial.k === k} intervalo={intervalo}
                asa={asaDe('venta', k)} {...subeBaja('venta', k)}
                onValor={ponValor} onCambia={g => cambiaVenta(venta.filas.map((x, j) => j === k ? g : x))} onQuita={() => cambiaVenta(venta.filas.filter((_, j) => j !== k))}/></div>)}
              {marca('venta', venta.filas.length, NARANJA)}
              {!venta.filas.length && vacia('Sin condiciones de venta: sale solo por la protección de abajo. Añádelas desde el catálogo con «+» o arrastrándolas aquí.')}
              {venta.filas.length > 1 && <div data-orden style={{ ...S.apagado, marginTop: 8 }}>{ORDEN_VENTA}</div>}
            </> : <div style={{ color: AMARILLO }}>Las condiciones de venta se ven y se cambian en el Editor clásico.</div>}
          </Tarjeta>

          {/* §470: «Cómo vendo», como «Cómo compro»; las otras formas de vender en un nivel ya son stops de «Protección» */}
          <Tarjeta titulo="Cómo vendo" datos={{ 'data-tarjeta': 'ordenVenta' }}>
            {!conVentas ? <div style={S.apagado}>Sin condiciones de venta: vendes solo por la protección de abajo.</div> : ordenV.ok ? <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <select style={mini} aria-label="Cómo vendo" value={ordenV.modo} onChange={e => setDef(d => ponModoVenta(d, e.target.value))}>
                  {TIPOS_VENTA.map(t => <option key={t.modo} value={t.modo}>{t.nombre}{t.modo === 'apertura' ? ' (lo normal)' : ''}</option>)}
                </select>
                <Ayuda texto={AYUDA_OPCIONES_VENTA} etiqueta="Opciones de «Cómo vendo»"/>
              </div>
              {ordenV.modo === 'minimo' && <div data-orden-minimo style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={linea}>La orden va en el mínimo de la vela de la señal y vende si el precio llega ahí. Cada vela que pasa sin vender, la orden <select style={mini} aria-label="Si no llega (venta)" value={ordenV.ajuste} onChange={e => setDef(d => ponAjusteVenta(d, e.target.value))}>{AJUSTES_VENTA.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Ayuda texto={AYUDA_ORDEN_VENTA} etiqueta="Orden en el mínimo de la vela de la señal"/></div>
                <div>
                  <label style={{ ...etiquetaCampo, fontWeight: 400, gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!ordenV.cancelar} onChange={e => setDef(d => ponCancelarVenta(d, e.target.checked ? { cond: copia(CANCELAR_VENTA_DEFECTO), env: null } : null))}/> Cancelar la orden si…</label>
                  {ordenV.cancelar && <Fila f={ordenV.cancelar} errores={errCancelarV} valores={valoresEf} tarjeta="cancelar" color={NARANJA} intervalo={intervalo} onValor={ponValor} onCambia={g => setDef(d => ponCancelarVenta(d, g))} onQuita={() => setDef(d => ponCancelarVenta(d, null))}/>}
                </div>
                <div style={S.apagado}>Ejemplo: la vela de la señal tiene mínimo en 48 €: vendo si en las velas siguientes baja a 48 €.</div>
              </div>}
              <div data-venta-proteccion style={{ ...S.apagado, marginTop: 8 }}>{VENTA_EN_PROTECCION}</div>
            </> : <div style={{ color: AMARILLO }}>La orden de venta usa una cancelación que las tarjetas no pueden enseñar. Se conserva tal cual.</div>}
          </Tarjeta>

          <Tarjeta titulo="Protección" color={VERDE_AZULADO} datos={{ 'data-tarjeta': 'proteccion' }} soltar={arrastre?.tipo === 'stop' ? soltarEn('proteccion') : null}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {caja('stop', <>Stop de pérdidas<Ayuda texto={AYUDA_OPCIONES_STOP} etiqueta="Opciones de «Stop de pérdidas»"/></>, <>
                {!prot.stops.length && <select style={mini} aria-label="Stop de pérdidas" value="" onChange={e => e.target.value && setDef(d => anadeStopDef(d, e.target.value))}>
                  <option value="">Ninguno</option>{TIPOS_STOP.map(t => <option key={t.tipo} value={t.tipo}>{t.nombre}</option>)}
                </select>}
                {prot.stops.map(({ s, editable }, k) => (
                  <div key={k} data-stop={s.tipo} {...(arrastre?.tipo === 'stop' ? sobre('proteccion', k) : {})} style={{ marginTop: k ? 10 : 0, paddingTop: k ? 8 : 0, borderTop: k ? `1px solid ${B.borde}` : 'none' }}>
                    {marca('proteccion', k, VERDE_AZULADO)}
                    {editable ? <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {prot.stops.length > 1 && <span data-asa draggable {...asaDe('proteccion', k)} title="Arrastra para cambiar el orden de los stops" aria-label="Mover el stop" style={{ cursor: 'grab', color: B.apagado, fontSize: 16, userSelect: 'none' }}>{ASA}</span>}
                        {prot.stops.length > 1 && <span style={S.apagado}>{k + 1}.</span>}
                        <select style={mini} aria-label="Tipo de stop" value={s.tipo} onChange={e => setDef(d => limpiaRetira(cambiaTipoStopDef(d, k, e.target.value)))}>{TIPOS_STOP.map(t => <option key={t.tipo} value={t.tipo}>{t.nombre}</option>)}</select>
                        <button style={{ ...S.enlace, color: B.apagado, marginLeft: 'auto' }} aria-label="Quitar este stop" onClick={() => setDef(d => limpiaRetira(quitaStopDef(d, k)))}>×</button>
                      </div>
                      <div style={linea}>{cuerpoStop(s, k)}{boton(`stop|${s.id || k}`)}</div>
                      <div style={{ ...S.apagado, marginTop: 4 }}>{ejemploStop(s)}</div>
                      {Object.values(errProt.stops[k] || {}).map((e, j) => <div key={j} style={{ color: ROJO, fontSize: 13, marginTop: 4 }}>{e}</div>)}
                    </> : <div style={S.secundario}>{k + 1}. {(t => t.charAt(0).toUpperCase() + t.slice(1))(fraseStopTarjeta(s, valoresEf))}. <span style={{ color: AMARILLO }}>(se cambia en el Editor clásico)</span></div>}
                  </div>
                ))}
                {marca('proteccion', prot.stops.length, VERDE_AZULADO)}
                {prot.stops.length > 1 && <div data-modo-stops style={{ ...linea, marginTop: 8 }}>Con varios stops:
                  <select style={mini} aria-label="Con varios stops" value={leeModoStops(def)} onChange={e => setDef(d => limpiaRetira(ponModoStops(d, e.target.value)))}>
                    <option value="enOrden">en su orden (el primero que se toca)</option><option value="masAlto">manda el más alto</option>
                  </select>
                  <Ayuda texto={AYUDA_MODO_STOPS} etiqueta="Con varios stops"/>
                </div>}
                {prot.stops.length > 1 && <div data-orden style={{ ...S.apagado, marginTop: 4 }}>{leeModoStops(def) === 'masAlto' ? ORDEN_STOPS_MAS_ALTO : ORDEN_STOPS}</div>}
                {prot.stops.length > 0 && <select style={{ ...mini, marginTop: 8 }} aria-label="Añadir otro stop" value="" onChange={e => e.target.value && setDef(d => anadeStopDef(d, e.target.value))}>
                  <option value="">+ Añadir otro stop</option>{TIPOS_STOP.map(t => <option key={t.tipo} value={t.tipo}>{t.nombre}</option>)}
                </select>}
              </>)}
              {caja('objetivo', 'Objetivo de ganancia (según el stop)', prot.objetivo.estado === 'otro' ? <div style={S.apagado}>Se cambia en el Editor clásico.</div> : <>
                <select style={mini} aria-label="Objetivo de ganancia" disabled={!prot.stops.length && prot.objetivo.estado === 'ninguno'} value={prot.objetivo.estado === 'ninguno' ? 'no' : 'si'}
                  onChange={e => setDef(d => ponSalida(d, 'objetivo', 'multiploR', e.target.value === 'si' ? DEFECTO_PROTECCION.objetivo : null))}>
                  <option value="no">Ninguno</option><option value="si">Vender al ganar…</option>
                </select>
                {!prot.stops.length && prot.objetivo.estado === 'ninguno' && <div style={{ ...S.apagado, marginTop: 6 }}>Necesita un stop: se calcula a partir de lo que arriesgas hasta el stop.</div>}
                {prot.objetivo.estado === 'veces' && <>
                  <div style={linea}>Vender al ganar <Numero valor={objetivoValor} error={errProt.objetivo} etiqueta="Veces lo que arriesgo" onCambia={v => numeroEn(prot.objetivo.valor, v, d => ponSalida(d, 'objetivo', 'multiploR', v))}/> veces lo que arriesgo</div>
                  {prot.stops.length > 0 && !errProt.objetivo && <div data-calculo style={{ ...S.apagado, marginTop: 4 }}>{calculoObjetivo}</div>}
                </>}
              </>, errProt.objetivo)}
              {caja('tiempo', 'Salida por tiempo', prot.tiempo.estado === 'otro' ? <div style={S.apagado}>Se cambia en el Editor clásico.</div> : <>
                <select style={mini} aria-label="Salida por tiempo" value={prot.tiempo.estado === 'ninguno' ? 'no' : 'si'} onChange={e => setDef(d => ponSalida(d, 'tope', 'velas', e.target.value === 'si' ? DEFECTO_PROTECCION.tiempo : null))}>
                  <option value="no">Ninguno</option><option value="si">Vender a las…</option>
                </select>
                {prot.tiempo.estado === 'velas' && <>
                  <div style={linea}>Vender a las <Numero valor={tiempoN} error={errProt.tiempo} etiqueta="Velas" onCambia={v => numeroEn(prot.tiempo.valor, v, d => ponSalida(d, 'tope', 'velas', v))}/> velas</div>
                  <div data-equivalencia style={{ ...S.apagado, marginTop: 4 }}>= {errProt.tiempo ? '[?]' : aTexto(tiempoN)} {intervalo === 'semanal' ? 'semanas, porque las velas son semanales' : 'días de mercado, porque las velas son diarias'}</div>
                </>}
              </>, errProt.tiempo)}
            </div>
            <div data-vigilancia style={{ ...linea, marginTop: 12 }}>
              Los stops y las salidas empiezan a vigilarse:
              <select style={mini} aria-label="Cuándo empiezan a vigilarse" value={vigilaDesdeLaCompra(def) ? 'compra' : 'siguiente'} onChange={e => setDef(d => ponVigilancia(d, e.target.value === 'compra'))}>
                <option value="siguiente">desde la vela siguiente a la compra</option><option value="compra">ya en la vela de la compra</option>
              </select>
              <Ayuda texto={AYUDA_VIGILANCIA} etiqueta="Cuándo empiezan a vigilarse"/>
            </div>
            {sinSalida && errorTarjeta('La estrategia necesita una forma de salir: una condición de venta, un stop o una salida por tiempo.')}
          </Tarjeta>

          <div data-ejecucion style={{ ...S.secundario, padding: '4px 4px 0' }}>{lineaEjecucion(def)}</div>
        </div>

        {/* ── Derecha: la regla, la comprobación y guardar ── */}
        <div data-columna="regla" style={{ flex: '1 1 260px', maxWidth: 380, minWidth: 0 }}>
          <Tarjeta titulo="La regla, en una frase" datos={{ 'data-tarjeta': 'regla' }}>
            <ReglaPorBloques partes={regla.partes}/>
          </Tarjeta>
          <Tarjeta titulo="Comprobación" datos={{ 'data-tarjeta': 'comprobacion' }}>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li data-comprueba="compra" style={{ color: sinCompra ? ROJO : B.texto }}>{sinCompra ? '✕ Falta la condición de compra' : '✓ Hay condición de compra'}</li>
              <li data-comprueba="salir" style={{ color: sinSalida ? ROJO : B.texto }}>{sinSalida ? '✕ Falta una forma de salir' : '✓ Hay forma de salir'}</li>
              {datos && datos.necesita > 0 && <li data-comprueba="datos" style={{ color: B.texto }}>{datos.ok
                ? `✓ Hay datos suficientes: la condición más larga necesita ${datos.necesita} velas previas.`
                : `✓ Necesita ${datos.necesita} velas previas: se cargarán automáticamente.`}</li>}
              {datos?.falta && <li data-comprueba="faltan" style={{ color: ROJO }}>{datos.falta.sinDatos
                ? `✕ ${nombreQuien(datos.falta.ticker)} todavía no está en los precios guardados de la app: el backtest lo descarga, pero sin él el filtro no dejaría comprar nunca.`
                : `✕ Para empezar el ${fechaCorta(datos.desdePeriodo)} hacen falta datos desde el ${fechaCorta(datos.falta.hace)}, y ${nombreQuien(datos.falta.ticker)} solo tiene desde el ${fechaCorta(datos.falta.tiene)}.`}</li>}
              {imposibles.map((x, k) => <li key={`imp${k}`} data-comprueba="combinacion" data-nivel={x.nivel} style={{ color: AMARILLO }}>⚠ {x.texto}</li>)}
              {nErrores > 0 && <li data-comprueba="errores" style={{ color: ROJO }}>✕ {plural(nErrores, 'error', 'errores')} en {zonas.map(([z]) => z).join(', ').replace(/, ([^,]*)$/, ' y $1')}</li>}
              {errClasico.map((e, k) => <li key={k} data-error-clasico style={{ color: ROJO, fontSize: 13 }}>{e}</li>)}
            </ul>
          </Tarjeta>

          {<button style={hayErrores || guardando ? S.botonDesactivado : S.botonVerde} disabled={hayErrores || guardando} onClick={guarda}>{guardando ? 'Guardando…' : 'Guardar y validar ›'}</button>}
          {hayErrores && <div data-aviso="corrige" style={{ ...S.secundario, marginTop: 6 }}>Corrige lo que está en rojo para continuar.</div>}
          {msg && <div style={{ color: ROJO, marginTop: 6 }}>{msg}</div>}
        </div>
      </div>
      </>}

      {preguntaTesis && (
        <Pregunta id="sin-guardar" texto={`Tienes cambios sin guardar en «${est.nombre.trim() || 'Sin nombre'}».`} aviso={preguntaTesis.fallo ? msgValores : null}>
          <button data-salida="guardar" disabled={!puedeGuardarBarra} onClick={() => respondeTesis('guardar')} style={puedeGuardarBarra ? S.botonVerde : S.botonDesactivado}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button data-salida="salir" disabled={guardando} onClick={() => respondeTesis('salir')} style={S.boton}>Salir sin guardar</button>
          <button data-salida="cancelar" disabled={guardando} onClick={() => respondeTesis('cancelar')} style={S.boton}>Cancelar</button>
        </Pregunta>)}
    </div>
  )
}

// components/TesisEditor.js — el editor de texto tipo Word de la pestaña «Tesis» (V9.1093, docs/tesis.md), con TipTap. Lo carga
// TesisPanel con next/dynamic (ssr: false), así que TipTap va en su propio trozo y el resto de la app no pesa más ni lo ve en el servidor.
// Guarda HTML (lo que da editor.getHTML()); solo se muestra lo que admiten estas extensiones: nada del contenido se ejecuta. Las imágenes
// (docs/tesis.md, «Imágenes y adjuntos») se guardan como referencia, <img data-archivo data-tamano>, sin URL: la URL firmada solo la lleva la pantalla, en la vista
// del nodo (vistaImagen), y por eso nunca llega a getHTML(). Las piezas puras (texto plano ↔ HTML, pegado, colores), en lib/tesis.js; los archivos, en lib/tesisArchivos.js.
// Props: valor (lo guardado o lo que se está escribiendo), onCambio (el nuevo valor), tesisId (null en una nueva sin guardar), ctx (función que da el ctx de cada llamada),
// onSubiendo (±1 por cada imagen que empieza o acaba de subir), onAbrirImagen (la ruta, al pulsar dos veces). La pantalla le pone una key nueva al abrir otra tesis.
import { useEffect, useRef, useState } from 'react'
import { EditorContent, Node as NodoTiptap, mergeAttributes, useEditor } from '@tiptap/react'
import { NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import { Color, TextStyle } from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Placeholder from '@tiptap/extension-placeholder'
import { Baseline, Bold, Columns3, Eraser, Highlighter, ImagePlus, IndentDecrease, IndentIncrease, Italic, Link2, List, ListOrdered, Minus, Redo2, Rows3, Strikethrough, Table as IconoTabla, Trash2, TriangleAlert, Underline, Undo2 } from 'lucide-react'
import { B } from '../lib/builder/estilo'
import { aClaro } from '../lib/tono/color'
import { COLORES_LETRA, COLORES_RESALTE, HOJA, TAMANOS_IMAGEN, direccionEnlace, imagenEnPegado, limpiarPegado, quitarImagenesAjenas, rutaImagenValida, tamanoImagen, textoAHtml, valorDelEditor } from '../lib/tesis'
import { ACEPTA_IMAGENES, AVISO_SIN_GUARDAR, AVISO_TIPO, avisoDe, borrar, carpetaDe, descargar, esImagenAdmitida, espacioUsado, listar, subir, tiendaUrls, urlFirmada, urlsFirmadas, usuarioDe } from '../lib/tesisArchivos'

const PISTA = 'Qué crees que va a pasar, qué tendría que ocurrir para entrar y qué te haría descartarla…'

// «Recuadro de aviso»: un bloque con fondo ámbar suave y borde dorado que envuelve párrafos, listas…, para destacar una conclusión.
const Recuadro = NodoTiptap.create({
  name: 'recuadro', group: 'block', content: 'block+', defining: true,
  parseHTML() { return [{ tag: 'div[data-recuadro]' }] },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { 'data-recuadro': '' }), 0] },
  addCommands() {
    return { alternaRecuadro: () => ({ state, tr, dispatch, commands }) => {
      // Con el cursor o la selección tocando un recuadro, se quita entero; si no, se pone.
      let pos = null, nodo = null
      state.doc.nodesBetween(state.selection.from, state.selection.to, (n, p) => { if (nodo) return false; if (n.type.name === this.name) { nodo = n; pos = p; return false } })
      if (!nodo) return commands.wrapIn(this.name)
      if (dispatch) tr.replaceWith(pos, pos + nodo.nodeSize, nodo.content)
      return true
    } }
  },
})

// La imagen en pantalla: su URL firmada (solo aquí), el aviso si no se puede ver y, con ella elegida, la barrita. No es React: es la vista de un nodo de
// ProseMirror, y la barrita va dentro para que se mueva con el texto. La marca de elegida (ProseMirror-selectednode) la pone ProseMirror y la pinta CSS.
const ICONO_PAPELERA = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f85149" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
function vistaImagen({ node, getPos, editor }, { tienda, acciones }) {
  let actual = node
  const dom = document.createElement('div'); dom.className = 'ts-img'; dom.setAttribute('data-imagen', '')
  const img = document.createElement('img'); img.alt = ''; img.draggable = false
  const nota = document.createElement('div'); nota.className = 'ts-img-nota'
  const barra = document.createElement('div'); barra.className = 'ts-img-barra'; barra.setAttribute('data-barra-imagen', '')
  const botonDe = (texto, pista, accion, html) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ts-img-boton'; b.title = pista; b.setAttribute('aria-label', pista)
    if (html) b.innerHTML = html; else b.textContent = texto
    b.addEventListener('mousedown', e => e.preventDefault())
    b.addEventListener('click', e => { e.preventDefault(); accion() })
    barra.appendChild(b)
    return b
  }
  const ponTamano = (tamano) => {
    const pos = getPos()
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...actual.attrs, tamano })
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)))
  }
  const tamanos = TAMANOS_IMAGEN.map(t => [t.id, botonDe(t.nombre, `Tamaño: ${t.nombre}`, () => ponTamano(t.id))])
  botonDe('Descargar', 'Descargar la imagen', () => acciones.descargar(actual.attrs.archivo))
  botonDe('', 'Quitar la imagen del texto', () => { const pos = getPos(); editor.view.dispatch(editor.state.tr.delete(pos, pos + actual.nodeSize)); editor.commands.focus() }, ICONO_PAPELERA)
  const pinta = () => {
    const ruta = actual.attrs.archivo, url = tienda.url(ruta)
    dom.setAttribute('data-tamano', tamanoImagen(actual.attrs.tamano))
    for (const [id, b] of tamanos) b.setAttribute('aria-pressed', String(id === tamanoImagen(actual.attrs.tamano)))
    if (url && img.getAttribute('src') !== url) img.setAttribute('src', url)
    img.style.display = url ? 'block' : 'none'
    nota.style.display = url ? 'none' : 'block'
    nota.textContent = tienda.rota(ruta) ? 'Imagen no disponible' : 'Cargando imagen…'
  }
  img.addEventListener('error', () => { img.removeAttribute('src'); tienda.fallo(actual.attrs.archivo); pinta() })
  dom.addEventListener('dblclick', () => acciones.abrir?.(actual.attrs.archivo))
  dom.append(img, nota, barra)
  const deja = tienda.oye(pinta)
  tienda.pide(actual.attrs.archivo)
  pinta()
  return {
    dom,
    update: (n) => { if (n.type !== actual.type) return false; actual = n; tienda.pide(n.attrs.archivo); pinta(); return true },
    stopEvent: (e) => !!e.target.closest?.('.ts-img-barra'),
    ignoreMutation: () => true,
    destroy: deja,
  }
}
// El hueco «Subiendo imagen…»: una decoración, no un nodo, así que nunca llega al texto guardado. Se mueve con lo que se escriba mientras sube.
const claveHuecos = new PluginKey('huecosImagen')
const pluginHuecos = () => new Plugin({
  key: claveHuecos,
  state: {
    init: () => DecorationSet.empty,
    apply(tr, set) {
      let s = set.map(tr.mapping, tr.doc)
      const m = tr.getMeta(claveHuecos)
      if (m?.pon) { const w = document.createElement('div'); w.className = 'ts-hueco'; w.textContent = 'Subiendo imagen…'; s = s.add(tr.doc, [Decoration.widget(m.pon.pos, w, { id: m.pon.id })]) }
      if (m?.quita) s = s.remove(s.find(null, null, x => x.id === m.quita))
      return s
    },
  },
  props: { decorations(st) { return claveHuecos.getState(st) } },
})
const ImagenTesis = NodoTiptap.create({
  name: 'imagenTesis', group: 'block', atom: true, selectable: true, draggable: true,
  addOptions() { return { tienda: null, acciones: {} } },
  addAttributes() {
    return {
      archivo: { default: null, parseHTML: e => e.getAttribute('data-archivo'), renderHTML: a => ({ 'data-archivo': a.archivo }) },
      tamano: { default: 'mediana', parseHTML: e => tamanoImagen(e.getAttribute('data-tamano')), renderHTML: a => ({ 'data-tamano': a.tamano }) },
    }
  },
  // Solo una referencia con forma de ruta de imagen; cualquier otro <img> no existe para el editor. El src, si lo trae, no se lee nunca.
  parseHTML() { return [{ tag: 'img[data-archivo]', getAttrs: e => (rutaImagenValida(e.getAttribute('data-archivo')) ? null : false) }] },
  renderHTML({ HTMLAttributes }) { return ['img', HTMLAttributes] },
  addNodeView() { return (props) => vistaImagen(props, this.options) },
  addProseMirrorPlugins() { return [pluginHuecos()] },
})

// Todo lo que admite el editor. Lo que no esté aquí (otras imágenes, código, fuentes, tamaños…) se descarta al abrir y al pegar.
export const extensionesTesis = (imagen = {}) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] }, blockquote: false, code: false, codeBlock: false,
    link: { openOnClick: true, autolink: true, defaultProtocol: 'https', HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' } },
  }),
  TextStyle, Color, Highlight.configure({ multicolor: true }),
  Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
  Recuadro,
  ImagenTesis.configure(imagen),
  Placeholder.configure({ placeholder: PISTA }),
]

// §435: los colores de letra y de resalte van escritos en el texto guardado («color: #ffaaa3»): en claro se cambian aquí, sin tocar la tesis.
const rgbDe = (h) => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`
export const CSS_TEXTO_CLARO = [...COLORES_LETRA.map(c => ['color', c.color]), ...COLORES_RESALTE.map(c => ['background-color', c.color])].map(([p, c]) => [c, rgbDe(c)].map(v => `[data-tono="claro"] .ts-zona [style*="${p}: ${v}"]`).join(', ') + ` { ${p}: ${aClaro(c)} !important }`).join('\n')
const CSS = `.ts-editor { display: flex; flex-direction: column; width: 100%; box-sizing: border-box; height: calc(100vh - 380px); min-height: 400px; resize: vertical; overflow: hidden; border: 1px solid ${B.borde}; border-radius: ${B.radioBoton}px; background: ${HOJA.fondo} }
.ts-barra { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 6px 8px; background: ${B.cabecera}; border-bottom: 1px solid ${B.borde} }
.ts-boton { display: inline-flex; align-items: center; justify-content: center; gap: 1px; min-width: 30px; height: 30px; padding: 0 5px; box-sizing: border-box; border: 1px solid transparent; border-radius: 6px; background: transparent; color: ${B.texto}; font-family: ${B.letra}; font-size: 13px; cursor: pointer }
.ts-boton:hover:not(:disabled) { background: ${B.borde} }
.ts-boton[aria-pressed="true"] { background: ${B.siguienteFondo}; border-color: ${B.siguienteBorde} }
.ts-boton:disabled { opacity: 0.35; cursor: not-allowed }
.ts-boton:focus-visible, .ts-estilo:focus-visible { outline: 2px solid ${B.enlace}; outline-offset: 1px }
.ts-sep { width: 1px; height: 20px; margin: 0 5px; background: ${B.borde} }
.ts-barra .ts-estilo { flex: none; width: auto; height: 30px; padding: 0 6px; border: 1px solid ${B.borde}; border-radius: 6px; background: ${B.fondo}; color: ${B.texto}; font-family: ${B.letra}; font-size: 13px; cursor: pointer }
.ts-zona { flex: 1; min-height: 0; overflow-y: auto; cursor: text }
.ts-zona .tiptap { min-height: 100%; box-sizing: border-box; padding: 32px 44px; outline: none; color: ${HOJA.texto}; font-family: ${B.letra}; font-size: 15px; line-height: 1.6; overflow-wrap: anywhere }
.ts-zona .tiptap > :first-child { margin-top: 0 }
.ts-zona p { margin: 0 0 0.7em }
.ts-zona h1, .ts-zona h2, .ts-zona h3 { color: ${HOJA.titulo}; line-height: 1.3; font-weight: 700; margin: 1.2em 0 0.5em }
.ts-zona h1 { font-size: 26px } .ts-zona h2 { font-size: 21px } .ts-zona h3 { font-size: 17px }
.ts-zona ul, .ts-zona ol { margin: 0 0 0.7em; padding-left: 26px }
.ts-zona ul { list-style: disc } .ts-zona ul ul { list-style: circle } .ts-zona ul ul ul { list-style: square } .ts-zona ol { list-style: decimal }
.ts-zona li > p { margin: 0 0 0.25em }
.ts-zona a { color: ${HOJA.enlace}; text-decoration: underline; cursor: pointer }
.ts-zona mark { color: inherit; padding: 0 2px; border-radius: 2px }
.ts-zona hr { border: none; border-top: 1px solid ${HOJA.borde}; margin: 1.4em 0 }
.ts-zona hr.ProseMirror-selectednode { border-top-color: ${HOJA.enlace} }
.ts-zona table { border-collapse: collapse; width: 100%; table-layout: fixed; margin: 0 0 1em }
.ts-zona th, .ts-zona td { position: relative; border: 1px solid ${HOJA.borde}; padding: 6px 10px; vertical-align: top; text-align: left }
.ts-zona th { background: ${HOJA.cabecera}; color: ${HOJA.titulo}; font-weight: 700 }
.ts-zona th p, .ts-zona td p { margin: 0 }
.ts-zona .selectedCell::after { content: ''; position: absolute; inset: 0; background: rgba(156, 194, 249, 0.18); pointer-events: none }
.ts-zona [data-recuadro] { background: ${HOJA.recuadroFondo}; border-left: 4px solid ${HOJA.recuadroBorde}; border-radius: 4px; padding: 12px 16px; margin: 0 0 1em }
.ts-zona [data-recuadro] > :last-child { margin-bottom: 0 }
.ts-zona p.is-editor-empty:first-child::before { content: attr(data-placeholder); float: left; height: 0; color: ${HOJA.apagado}; pointer-events: none }
.ts-menu { position: fixed; z-index: 2500; padding: 8px; background: ${B.tarjeta}; border: 1px solid ${B.borde}; border-radius: ${B.radioBoton}px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45); font-family: ${B.letra}; font-size: 13px; color: ${B.texto} }
.ts-muestras { display: grid; grid-template-columns: repeat(4, 30px); gap: 6px; margin-bottom: 8px }
.ts-muestra { width: 30px; height: 30px; border: 1px solid ${B.borde}; border-radius: 6px; cursor: pointer; font-weight: 700; font-size: 14px; background: ${HOJA.fondo} }
.ts-muestra:hover, .ts-quita:hover { outline: 2px solid ${B.enlace} }
.ts-quita { width: 100%; padding: 5px 8px; border: 1px solid ${B.borde}; border-radius: 6px; background: transparent; color: ${B.texto}; font-family: ${B.letra}; font-size: 13px; cursor: pointer }
.ts-campo { width: 260px; box-sizing: border-box; padding: 6px 8px; border: 1px solid ${B.borde}; border-radius: 6px; background: ${B.fondo}; color: ${B.texto}; font-family: ${B.letra}; font-size: 13px }
.ts-aviso { flex: none; padding: 5px 12px; background: ${HOJA.recuadroFondo}; color: #f2d675; font-size: 13px; border-bottom: 1px solid ${B.borde} }
${TAMANOS_IMAGEN.map(t => `.ts-img[data-tamano="${t.id}"] { width: ${t.ancho}% }`).join(' ')}
.ts-img { position: relative; margin: 0 0 0.9em; max-width: 100%; cursor: pointer; line-height: 0; border-radius: 4px; outline: 2px solid transparent; outline-offset: 2px }
.ts-img img { width: 100%; height: auto; border-radius: 4px }
.ts-img.ProseMirror-selectednode { outline-color: #79c0ff }
.ts-img-nota, .ts-hueco { padding: 18px 14px; border: 1px dashed ${HOJA.borde}; border-radius: 4px; color: ${HOJA.apagado}; font-size: 13px; line-height: 1.4 }
.ts-hueco { margin: 0 0 0.9em; max-width: 60% }
.ts-img-barra { display: none; position: absolute; top: 6px; left: 6px; z-index: 5; gap: 2px; padding: 3px; align-items: center; white-space: nowrap; line-height: 1.4; background: ${B.tarjeta}; border: 1px solid ${B.borde}; border-radius: 6px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45); cursor: default }
.ts-img.ProseMirror-selectednode .ts-img-barra { display: inline-flex }
.ts-img-boton { display: inline-flex; align-items: center; height: 26px; padding: 0 8px; border: 1px solid transparent; border-radius: 4px; background: transparent; color: ${B.texto}; font-family: ${B.letra}; font-size: 12px; cursor: pointer }
.ts-img-boton:hover { background: ${B.borde} }
.ts-img-boton[aria-pressed="true"] { background: ${B.siguienteFondo}; border-color: ${B.siguienteBorde} }`

const Sep = () => <span className="ts-sep" aria-hidden="true"/>
const Boton = ({ id, pista, on, activo = true, accion, children, referencia }) => (
  <button ref={referencia} type="button" className="ts-boton" data-boton={id} title={pista} aria-label={pista} aria-pressed={on === undefined ? undefined : !!on} disabled={!activo}
    onMouseDown={e => e.preventDefault()} onClick={accion}>{children}</button>)
const I = { size: 16, strokeWidth: 2, 'aria-hidden': true }

export default function TesisEditor({ valor, onCambio, tesisId = null, ctx = null, onSubiendo = null, onAbrirImagen = null }) {
  const base = useRef(null)      // { html, valor }: el contenido al abrir
  const ultimo = useRef(valor)   // lo último que se le ha pasado a la pantalla
  const [aviso, setAviso] = useState(null)
  const [menu, setMenu] = useState(null)   // { que: 'color' | 'resalte' | 'enlace', x, y }
  const [direccion, setDireccion] = useState('')
  const [malEnlace, setMalEnlace] = useState(false)
  const reloj = useRef(null)
  const elegir = useRef(null)
  const props = useRef(null)     // las props de ahora: una tesis nueva recibe su tesisId al guardarla, sin montar el editor otra vez
  props.current = { tesisId, ctx, onSubiendo, onAbrirImagen }
  const avisa = (texto) => { setAviso(texto); clearTimeout(reloj.current); reloj.current = setTimeout(() => setAviso(null), 6000) }
  const tienda = useRef(null)
  if (!tienda.current) tienda.current = tiendaUrls((rutas) => urlsFirmadas(props.current.ctx(), rutas))
  const carpeta = () => { const { tesisId: id, ctx: c } = props.current, u = id != null && c ? usuarioDe(c() || {}) : null; return u ? carpetaDe(u, id, 'imagen') : null }
  const acciones = useRef({
    abrir: (ruta) => props.current.onAbrirImagen?.(ruta),
    descargar: async (ruta) => {
      try {
        const c = props.current.ctx(), fila = (await listar(c, props.current.tesisId)).find(f => f.ruta === ruta)
        await descargar(c, fila || { ruta, nombre: ruta.split('/').pop() })
      } catch (e) { avisa(e.message) }
    },
  })
  // Sube las imágenes una a una y pone cada una donde estaba el cursor. Si mientras sube se cierra el editor (otra tesis, «Salir sin guardar»), no se queda huérfana: se borra.
  const subeImagenes = async (vista, archivos, pos) => {
    const { tesisId: id, ctx: dame } = props.current
    if (id == null || !dame) { avisa(AVISO_SIN_GUARDAR); return }
    let usados = 0
    try { usados = await espacioUsado(dame()) } catch (e) { avisa(e.message); return }
    for (const archivo of archivos) {
      const no = avisoDe(archivo, usados)
      if (no) { avisa(no); continue }
      usados += archivo.size
      const hueco = {}
      if (vista.isDestroyed) return
      vista.dispatch(vista.state.tr.setMeta(claveHuecos, { pon: { id: hueco, pos: Math.min(pos, vista.state.doc.content.size) } }))
      props.current.onSubiendo?.(1)
      try {
        const c = dame(), fila = await subir(c, { tesisId: id, clase: 'imagen', archivo })
        if (vista.isDestroyed) { await borrar(dame(), [fila]); continue }
        tienda.current.pon(fila.ruta, await urlFirmada(c, fila.ruta))
        if (vista.isDestroyed) { await borrar(dame(), [fila]); continue }
        const donde = claveHuecos.getState(vista.state).find(null, null, x => x.id === hueco)[0]?.from ?? vista.state.selection.from
        const nodo = vista.state.schema.nodes.imagenTesis.create({ archivo: fila.ruta, tamano: 'mediana' })
        vista.dispatch(vista.state.tr.setMeta(claveHuecos, { quita: hueco }).replaceRangeWith(donde, donde, nodo))
      } catch (e) {
        if (!vista.isDestroyed) { vista.dispatch(vista.state.tr.setMeta(claveHuecos, { quita: hueco })); avisa(e.message) }
      } finally { props.current.onSubiendo?.(-1) }
    }
  }
  // Una imagen sola, pegada o arrastrada, se sube; con texto (Word) se pega el texto. Lo demás, sin los <img> ajenos, y con su aviso.
  const alPegar = (vista, dt, pos) => {
    if (!dt) return false
    const archivos = [...dt.files]
    const r = imagenEnPegado({ html: dt.getData('text/html'), texto: dt.getData('text/plain'), archivos, carpeta: carpeta(), esImagen: f => esImagenAdmitida(f.name, f.type), avisoTipo: AVISO_TIPO })
    if (r.aviso) avisa(r.aviso)
    if (r.subir) subeImagenes(vista, archivos.filter(f => esImagenAdmitida(f.name, f.type)), pos())
    return r.bloquea
  }

  const editor = useEditor({
    extensions: extensionesTesis({ tienda: tienda.current, acciones: acciones.current }),
    content: textoAHtml(valor),
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,   // la barra refleja dónde está el cursor
    editorProps: {
      attributes: { 'aria-label': 'Texto de la tesis', 'data-texto-editor': '', spellcheck: 'true' },
      transformPastedHTML: (html) => quitarImagenesAjenas(limpiarPegado(html), carpeta()).html,
      handlePaste: (vista, e) => alPegar(vista, e.clipboardData, () => vista.state.selection.from),
      handleDrop: (vista, e, _trozo, movido) => (movido ? false : alPegar(vista, e.dataTransfer, () => vista.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? vista.state.selection.from)),
    },
    onUpdate: ({ editor: ed }) => {
      const v = valorDelEditor(ed.getHTML(), ed.isEmpty, base.current)
      ultimo.current = v
      onCambio(v)
    },
  })
  // Lo que el editor deja del contenido al abrir es la referencia de «sin cambios» (una tesis antigua en texto plano no se marca sola).
  useEffect(() => { if (editor && !base.current) base.current = { html: editor.getHTML(), valor } }, [editor])
  // Si el valor cambia desde fuera (no por escribir), el editor lo toma sin avisar de vuelta.
  useEffect(() => {
    if (!editor || valor === ultimo.current) return
    ultimo.current = valor
    editor.commands.setContent(textoAHtml(valor), { emitUpdate: false })
    base.current = { html: editor.getHTML(), valor }
  }, [editor, valor])
  useEffect(() => () => clearTimeout(reloj.current), [])
  useEffect(() => {
    if (!menu) return
    const fuera = (e) => { if (!e.target.closest?.('[data-menu-editor]')) setMenu(null) }
    const tecla = (e) => { if (e.key === 'Escape') { setMenu(null); editor?.commands.focus() } }
    document.addEventListener('mousedown', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla) }
  }, [menu, editor])

  if (!editor) return <div data-texto className="ts-editor ts-texto"><style>{CSS}</style><style>{CSS_TEXTO_CLARO}</style></div>

  const c = () => editor.chain().focus()
  const estilo = [1, 2, 3].find(level => editor.isActive('heading', { level })) || (editor.isActive('paragraph') ? 'p' : '')
  const cambiaEstilo = (v) => { if (v === 'p') c().setParagraph().run(); else c().setHeading({ level: Number(v) }).run() }
  const enTabla = editor.isActive('table')
  const abreMenu = (que, e) => {
    if (menu?.que === que) { setMenu(null); return }
    const r = e.currentTarget.getBoundingClientRect()
    setMenu({ que, x: Math.min(r.left, window.innerWidth - 300), y: r.bottom + 4 })
    if (que === 'enlace') { setDireccion(editor.getAttributes('link').href || ''); setMalEnlace(false) }
  }
  const color = (x) => { (x ? c().setColor(x) : c().unsetColor()).run(); setMenu(null) }
  const resalte = (x) => { (x ? c().setHighlight({ color: x }) : c().unsetHighlight()).run(); setMenu(null) }
  const ponEnlace = () => {
    const href = direccionEnlace(direccion)
    if (!href) { setMalEnlace(true); return }
    if (editor.state.selection.empty && !editor.isActive('link')) c().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run()
    else c().extendMarkRange('link').setLink({ href }).run()
    setMenu(null)
  }
  const quitaEnlace = () => { c().extendMarkRange('link').unsetLink().run(); setMenu(null) }
  const colorActual = editor.getAttributes('textStyle').color, resalteActual = editor.getAttributes('highlight').color

  return (
    <div data-texto className="ts-editor ts-texto">
      <style>{CSS}</style><style>{CSS_TEXTO_CLARO}</style>
      <div className="ts-barra" role="toolbar" aria-label="Formato del texto">
        <Boton id="deshacer" pista="Deshacer (Ctrl+Z)" activo={editor.can().undo()} accion={() => c().undo().run()}><Undo2 {...I}/></Boton>
        <Boton id="rehacer" pista="Rehacer (Ctrl+Y)" activo={editor.can().redo()} accion={() => c().redo().run()}><Redo2 {...I}/></Boton>
        <Sep/>
        <select className="ts-estilo" data-estilo title="Estilo del párrafo" aria-label="Estilo del párrafo" value={estilo} onChange={e => cambiaEstilo(e.target.value)}>
          {estilo === '' && <option value="">—</option>}
          <option value="p">Texto normal</option><option value="1">Título 1</option><option value="2">Título 2</option><option value="3">Título 3</option>
        </select>
        <Sep/>
        <Boton id="negrita" pista="Negrita (Ctrl+B)" on={editor.isActive('bold')} accion={() => c().toggleBold().run()}><Bold {...I}/></Boton>
        <Boton id="cursiva" pista="Cursiva (Ctrl+I)" on={editor.isActive('italic')} accion={() => c().toggleItalic().run()}><Italic {...I}/></Boton>
        <Boton id="subrayado" pista="Subrayado (Ctrl+U)" on={editor.isActive('underline')} accion={() => c().toggleUnderline().run()}><Underline {...I}/></Boton>
        <Boton id="tachado" pista="Tachado" on={editor.isActive('strike')} accion={() => c().toggleStrike().run()}><Strikethrough {...I}/></Boton>
        <Sep/>
        <span data-menu-editor style={{ display: 'contents' }}>
          <Boton id="color" pista="Color de letra" on={!!colorActual} accion={e => abreMenu('color', e)}><Baseline {...I} color={colorActual || 'currentColor'}/></Boton>
          <Boton id="resalte" pista="Resaltado" on={!!resalteActual} accion={e => abreMenu('resalte', e)}><Highlighter {...I}/></Boton>
        </span>
        <Sep/>
        <Boton id="vinetas" pista="Viñetas" on={editor.isActive('bulletList')} accion={() => c().toggleBulletList().run()}><List {...I}/></Boton>
        <Boton id="numerada" pista="Lista numerada" on={editor.isActive('orderedList')} accion={() => c().toggleOrderedList().run()}><ListOrdered {...I}/></Boton>
        <Boton id="sangria-mas" pista="Aumentar sangría (meter el punto dentro del anterior)" activo={editor.can().sinkListItem('listItem')} accion={() => c().sinkListItem('listItem').run()}><IndentIncrease {...I}/></Boton>
        <Boton id="sangria-menos" pista="Reducir sangría (sacar el punto)" activo={editor.can().liftListItem('listItem')} accion={() => c().liftListItem('listItem').run()}><IndentDecrease {...I}/></Boton>
        <Sep/>
        <Boton id="tabla" pista="Insertar una tabla de 3×3 con fila de cabecera" activo={!enTabla} accion={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><IconoTabla {...I}/></Boton>
        <Boton id="fila-mas" pista="Añadir una fila" activo={enTabla} accion={() => c().addRowAfter().run()}><Rows3 {...I}/>+</Boton>
        <Boton id="fila-menos" pista="Quitar la fila" activo={enTabla} accion={() => c().deleteRow().run()}><Rows3 {...I}/>−</Boton>
        <Boton id="columna-mas" pista="Añadir una columna" activo={enTabla} accion={() => c().addColumnAfter().run()}><Columns3 {...I}/>+</Boton>
        <Boton id="columna-menos" pista="Quitar la columna" activo={enTabla} accion={() => c().deleteColumn().run()}><Columns3 {...I}/>−</Boton>
        <Boton id="tabla-borrar" pista="Borrar la tabla" activo={enTabla} accion={() => c().deleteTable().run()}><Trash2 {...I}/></Boton>
        <Sep/>
        <Boton id="recuadro" pista="Recuadro de aviso, para destacar una conclusión" on={editor.isActive('recuadro')} accion={() => c().alternaRecuadro().run()}><TriangleAlert {...I}/></Boton>
        <Boton id="linea" pista="Línea separadora" accion={() => c().setHorizontalRule().run()}><Minus {...I}/></Boton>
        <Boton id="imagen" pista="Imagen: elegirla desde el PC (también se puede pegar o arrastrar)" accion={() => { if (props.current.tesisId == null) avisa(AVISO_SIN_GUARDAR); else elegir.current?.click() }}><ImagePlus {...I}/> Imagen</Boton>
        <input ref={elegir} type="file" hidden multiple accept={ACEPTA_IMAGENES} data-elegir-imagen onChange={e => { const xs = [...e.target.files]; e.target.value = ''; subeImagenes(editor.view, xs, editor.state.selection.from) }}/>
        <span data-menu-editor style={{ display: 'contents' }}>
          <Boton id="enlace" pista="Enlace" on={editor.isActive('link')} accion={e => abreMenu('enlace', e)}><Link2 {...I}/></Boton>
        </span>
        <Boton id="quitar-formato" pista="Quitar formato" accion={() => c().unsetAllMarks().clearNodes().run()}><Eraser {...I}/></Boton>
      </div>
      {aviso && <div className="ts-aviso" data-aviso-imagen role="status">{aviso}</div>}
      <div className="ts-zona" onMouseDown={e => { if (e.target === e.currentTarget) { e.preventDefault(); editor.commands.focus('end') } }}><EditorContent editor={editor}/></div>

      {menu && (
        <div className="ts-menu" data-menu-editor style={{ left: menu.x, top: menu.y }}>
          {menu.que === 'color' && <>
            <div className="ts-muestras">{COLORES_LETRA.map(x => <button key={x.color} type="button" className="ts-muestra" title={x.nombre} aria-label={x.nombre} style={{ color: x.color }} onMouseDown={e => e.preventDefault()} onClick={() => color(x.color)}>A</button>)}</div>
            <button type="button" className="ts-quita" onMouseDown={e => e.preventDefault()} onClick={() => color(null)}>Sin color</button>
          </>}
          {menu.que === 'resalte' && <>
            <div className="ts-muestras">{COLORES_RESALTE.map(x => <button key={x.color} type="button" className="ts-muestra" title={x.nombre} aria-label={x.nombre} style={{ background: x.color, color: HOJA.texto }} onMouseDown={e => e.preventDefault()} onClick={() => resalte(x.color)}>A</button>)}</div>
            <button type="button" className="ts-quita" onMouseDown={e => e.preventDefault()} onClick={() => resalte(null)}>Sin resaltado</button>
          </>}
          {menu.que === 'enlace' && <form onSubmit={e => { e.preventDefault(); ponEnlace() }} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input className="ts-campo" autoFocus aria-label="Dirección del enlace" placeholder="https://…" value={direccion} onChange={e => { setDireccion(e.target.value); setMalEnlace(false) }}/>
            {malEnlace && <div style={{ color: '#ff8b8b' }}>Esa dirección no vale (http, https o correo).</div>}
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="ts-quita">Poner enlace</button>
              {editor.isActive('link') && <button type="button" className="ts-quita" onClick={quitaEnlace}>Quitar enlace</button>}
            </div>
          </form>}
        </div>)}
    </div>
  )
}

// components/PanelAlertas.js — las ALERTAS NUEVAS en la app (docs/builder.md §218; boceto bocetos/alertas-desde-cero.html):
//   useAlertas()      el estado: todas las alertas y los últimos saltos del usuario, recargados cada minuto y al volver a la pestaña
//                     (el comprobador de Windows, scripts/alertas/, escribe los saltos en la base).
//   PanelAlertas      la pestaña «Alertas» junto a «Resumen»: las alertas de ESTE valor, cuánto les falta, y «Saltaron».
//   VentanaAlerta     la ventana «Nueva alerta» / «Cambiar alerta» con la frase «Así se lee».
// La 🔔 vieja se retiró en §372 y su tabla «alarms» se borró en §389 (copia en backups/alarms_borrada_20261212.json).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MONO } from '../lib/utils'
import { hayConfigSupabase, ctxConSesion, fetchConSesion } from '../lib/supabase'
import { estadoComprobador } from '../lib/alertas/comprobadorEstado'
import { leerAlertas, leerSaltos, guardarAlerta, cambiarAlerta, borrarAlerta, marcarVistos } from '../lib/alertas/guardadas'
import { avisaDe, validaAlerta, sentidoToca, fmt, esHoras } from '../lib/alertas/motor'
import { velasAlerta } from '../lib/alertas/horas'
import { enEspera, resumenAlerta, asiSeLee, distancia, textoDistancia, textoFalta, ordenaPorCercania, agrupaSaltos, textoSalto, TEXTO_DESPUES, cuandoSeMira, fechaEs, esDeGrupo, nombreGrupo, esAlertaSenal } from '../lib/alertas/pantalla'
import { SETUPS_PATRON } from '../lib/alertas/patrones'
import { SETUPS } from '../lib/screener/oportunidades'
import { listarVistas } from '../lib/screener/vistasBase'
import { cambiaFormaDibujo } from '../lib/alertas/dibujo'
import BuscadorEstrategia from './BuscadorEstrategia'
import { FilaVelas } from './BarraGrafico'
import { velasPorDefecto } from '../lib/condicionesSimulacion'
import Ayuda from './BuilderAyuda'
import FilasAlerta from './FilasAlerta'

const RECARGA_MS = 60 * 1000
// §219: cómo se dibujan las líneas de alerta en el gráfico (una sola forma para todas; se recuerda en el navegador, como los dibujos).
// trazo: el estilo de línea de lightweight-charts (0 continua, 2 discontinua, 1 puntos). Por defecto amarillas y discontinuas, para no
// confundirlas con las operaciones (verdes y rojas); ▲ / ▼ junto al precio dice si avisa al subir o al bajar.
export const ESTILO_LINEAS_DEFECTO = Object.freeze({ color: '#ffd166', grosor: 1, trazo: 2 })
export const COLORES_LINEAS = Object.freeze(['#ffd166', '#ff9f43', '#e6edf3', '#00d4ff', '#b388ff', '#ff6ec7'])
export const TRAZOS_LINEAS = Object.freeze([[2, 'discontinua', '- - -'], [0, 'continua', '———'], [1, 'de puntos', '· · ·']])
export function useEstiloLineas() {
  const [e, setE] = useState(ESTILO_LINEAS_DEFECTO)
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('alertas.estiloLineas') || 'null'); if (v && typeof v.color === 'string') setE({ ...ESTILO_LINEAS_DEFECTO, ...v }) } catch (_) {} }, [])
  const pon = useCallback((c) => setE(x => { const n = { ...x, ...c }; try { localStorage.setItem('alertas.estiloLineas', JSON.stringify(n)) } catch (_) {} return n }), [])
  return [e, pon]
}
const VERDE = '#00e5a0', ROJO = '#ff4d6d', AMARILLO = '#ffd166', GRIS = 'var(--text3)', CLARO = '#9db1c8'

// activo: false mientras no hay sesión iniciada (no se pide nada: un 401 haría saltar «Tu sesión ha caducado»).
// §363: la última pasada del comprobador (de /api/alertas-estado; se puede pasar leeComprobador para las comprobaciones).
const leeComprobadorDeVerdad = async () => { const r = await fetchConSesion('/api/alertas-estado', {}, (jwt) => (jwt ? { 'x-supa-jwt': jwt } : {})); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }
export function useAlertas({ ctx: ctxProp, activo = true, leeComprobador = leeComprobadorDeVerdad } = {}) {
  const ctx = useMemo(() => (ctxProp !== undefined ? ctxProp : hayConfigSupabase() ? ctxConSesion() : null), [ctxProp])
  const [alertas, setAlertas] = useState([])
  const [saltos, setSaltos] = useState([])
  const [error, setError] = useState(null)
  const [ultimaPasada, setUltimaPasada] = useState(undefined)   // undefined = sin leer; null = nunca
  const [precios, setPrecios] = useState({})   // §420: los de la última pasada del comprobador (para lo que le falta a cada alerta)
  const [grupos, setGrupos] = useState({ listas: [], vistas: [] })   // §364: tus listas de la Watchlist y tus vistas del screener (nombres)
  const vivo = useRef(true)
  const recarga = useCallback(async () => {
    if (!ctx || !activo) return
    try {
      const [a, s] = await Promise.all([leerAlertas(ctx), leerSaltos(ctx, null, 200)])
      if (!vivo.current) return
      setAlertas(Array.isArray(a) ? a : []); setSaltos(Array.isArray(s) ? s : []); setError(null)
    } catch (e) { if (vivo.current) setError(e.message) }
    try { const u = await leeComprobador?.(); if (vivo.current) { setUltimaPasada(u?.ultima ?? null); setPrecios(u?.precios || {}) } } catch (_) {}
    try {
      const [l, v] = await Promise.all([(ctx.fetch || fetch)(`${ctx.url}/rest/v1/watchlist_lists?select=id,name&order=name`, { headers: ctx.headers }).then(r => (r.ok ? r.json() : [])), listarVistas(ctx).catch(() => [])])
      if (vivo.current) setGrupos({ listas: Array.isArray(l) ? l : [], vistas: Array.isArray(v) ? v : [] })
    } catch (_) {}
  }, [ctx, activo])
  useEffect(() => {
    vivo.current = true
    recarga()
    const t = setInterval(recarga, RECARGA_MS)
    const alVolver = () => { if (document.visibilityState === 'visible') recarga() }
    document.addEventListener('visibilitychange', alVolver)
    return () => { vivo.current = false; clearInterval(t); document.removeEventListener('visibilitychange', alVolver) }
  }, [recarga])
  // Cambios con la lista al día al momento (y luego se lee de la base).
  const guardar = useCallback(async (a) => { const fila = await guardarAlerta(ctx, a); setAlertas(xs => [fila, ...xs.filter(x => x.id !== fila.id)]); recarga(); return fila }, [ctx, recarga])
  const cambiar = useCallback(async (id, cambios) => { setAlertas(xs => xs.map(x => (x.id === id ? { ...x, ...cambios } : x))); try { await cambiarAlerta(ctx, id, cambios) } finally { recarga() } }, [ctx, recarga])
  const borrar = useCallback(async (id) => { setAlertas(xs => xs.filter(x => x.id !== id)); try { await borrarAlerta(ctx, id) } finally { recarga() } }, [ctx, recarga])
  const vistos = useCallback(async (q) => { setSaltos(xs => xs.map(x => ((q.ids ? q.ids.includes(x.id) : x.simbolo === q.simbolo) ? { ...x, visto: true } : x))); try { await marcarVistos(ctx, q) } finally { recarga() } }, [ctx, recarga])
  const sinVer = agrupaSaltos(saltos).filter(g => g.sinVer).length   // avisos, no valores: 30 valores de una señal son un aviso
  useEffect(() => { if (!activo) { setAlertas([]); setSaltos([]); setError(null) } }, [activo])
  return { alertas, saltos, error, sinVer, recarga, guardar, cambiar, borrar, vistos, disponible: !!ctx && activo, ultimaPasada, precios, grupos }
}

const boton = (extra = {}) => ({ background: 'transparent', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--text2)', fontFamily: MONO, fontSize: 10, padding: '2px 6px', cursor: 'pointer', ...extra })
const hora = (ts) => { const d = new Date(ts); if (Number.isNaN(d.getTime())) return ''; const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}` }

const AYUDA = 'Cómo funcionan las alertas\n\n' +
  '• Se miran SOLAS, aunque la app esté cerrada: una tarea de Windows cada 5 minutos, de lunes a viernes de 09:00 a 23:00 (hace falta el PC encendido y la base en marcha).\n' +
  '• Activas: arriba las de precio, de la que está más cerca de saltar a la más lejana; debajo, las que esperan una señal. El precio de los valores que no tienes abiertos es el de la última comprobación.\n' +
  '• El punto de cada una dice cómo está: verde que late despacio = vigilando; ámbar que late deprisa = le falta menos de un 2 %; amarillo sin latir = ya saltó y espera a dejar de cumplirse para volver a avisar; hueco = apagada; 🔔 que se balancea = ha saltado y no lo has visto.\n' +
  '• Pulsa una alerta y su gráfico te la enseña: la línea del precio más gruesa, o tu línea dibujada iluminada, una tarjeta que dice qué es y una 🔔 en las velas en las que ya saltó. Pulsa fuera, o la ✕ de la tarjeta, para soltarla.\n' +
  '• Saltaron: los avisos, primero los que no has visto. Los de una misma señal del mismo día van juntos; pulsa para ver sus valores.\n' +
  '• «Toca el precio» mira el máximo y el mínimo del día, no solo el cierre: salta aunque solo toque el precio un momento entre dos pasadas.\n' +
  'Ejemplo: «Toca 100» con el precio a 95 (le falta un 5,3 %); a las 16:42 sube a 100,30 y a las 16:45 ya está en 99,80. La pasada de las 16:45 ve que el máximo del día es 100,30 y avisa.\n' +
  '• «Cierra por encima / por debajo» y «Condición» se miran al cierre del día (pasadas de después de las 22:00) o, si eliges velas de 15 min, 1 h o 4 h, al cierre de cada vela.\n' +
  '• Las líneas discontinuas del gráfico son tus alertas de precio (su color, grosor y trazo, en ⚙). La elegida se mueve arrastrándola o con las flechas ↑ ↓ (cada pulsación, un 0,1 % del precio; con Mayúsculas, un 1 %), Supr la borra y Esc la suelta. Si está a más de un 15 % del precio, sale como una etiqueta en el borde, para no aplastar las velas.\n' +
  '• Doble clic en el gráfico o 🎯 crea una nueva en ese precio.'

// §420: las animaciones, en un solo sitio (las usan la pestaña, la bandeja, la 🔔 y el gráfico). Con «reducir movimiento» de Windows, ninguna.
export const CSS_ALERTAS = `
@keyframes campanaAlerta{0%,60%,100%{transform:rotate(0)}10%{transform:rotate(16deg)}20%{transform:rotate(-14deg)}30%{transform:rotate(10deg)}40%{transform:rotate(-8deg)}50%{transform:rotate(4deg)}}
@keyframes alertaLatido{0%{box-shadow:0 0 0 0 var(--late)}70%,100%{box-shadow:0 0 0 6px transparent}}
@keyframes alertaBrillo{from{opacity:.25}to{opacity:.75}}
.al-campana{display:inline-block;transform-origin:50% 0;animation:campanaAlerta 1.6s ease-in-out infinite}
.al-punto{display:inline-block;width:8px;height:8px;border-radius:50%;flex-shrink:0;box-sizing:border-box}
.al-punto[data-estado=vigilando]{background:#00e5a0;--late:rgba(0,229,160,.55);animation:alertaLatido 3s ease-out infinite}
.al-punto[data-estado=cerca]{background:#ff9f43;--late:rgba(255,159,67,.8);animation:alertaLatido 1.1s ease-out infinite}
.al-punto[data-estado=espera]{background:#ffd166}
.al-punto[data-estado=apagada]{border:1.5px solid #7a9bc0}
.al-brillo{animation:alertaBrillo .8s ease-in-out infinite alternate}
.al-fila{position:relative;cursor:pointer}.al-fila:hover{background:rgba(120,160,210,.10)}
.al-acc{position:absolute;right:6px;bottom:5px;display:none;gap:4px;background:var(--bg2);border-radius:4px}
.al-fila:hover .al-acc,.al-fila:focus-within .al-acc{display:flex}
.al-fila[data-elegida] .al-acc{display:flex;position:static;margin:6px 0 0 15px;background:transparent}
@media (prefers-reduced-motion:reduce){.al-campana,.al-punto,.al-brillo{animation:none!important}}`
export const EstiloAlertas = () => <style>{CSS_ALERTAS}</style>

const NOMBRE_ESTADO = { vigilando: 'Encendida: vigilando', cerca: 'Encendida y muy cerca: le falta menos de un 2 %', espera: 'Encendida, pero ya saltó: espera a que deje de cumplirse para volver a avisar (o su línea está donde el precio ya había pasado, y espera a que vuelva a cruzarla)', apagada: 'Apagada: no avisa' }
const Punto = ({ estado }) => <span className="al-punto" data-estado={estado} title={NOMBRE_ESTADO[estado]}/>
const CORTAS = { '15m': '15m', '1h': '1h', '4h': '4h', diario: 'D', diarias: 'D', semanal: 'W', semanales: 'W' }
// Las velas con las que mira una alerta, para su pastilla (nada en las de precio al momento).
const pastillaVelas = (a) => velasAlerta(a) || (a.tipo === 'toca' || a.tipo === 'movimiento' ? null : a.tipo === 'estrategia' ? CORTAS[a.regla?.velas] || null : 'D')
const Pastilla = ({ t }) => (t ? <span data-pastilla-velas style={{ border: '1px solid var(--border)', borderRadius: 4, padding: '0 5px', color: 'var(--text)', fontSize: 11 }}>{t}</span> : null)

// Un aviso (o varios de una misma señal el mismo día). onSalto(salto) lo enseña en su gráfico; onVistos(ids) lo marca como visto.
function FilaAviso({ g, onSalto, onVistos, dato = 'aviso' }) {
  const [abierto, setAbierto] = useState(false)
  const varios = g.saltos.length > 1, s = g.saltos[0], ver = (x) => { if (!x.visto) onVistos([x.id]); onSalto?.(x) }
  return (
    <div {...{ [`data-${dato}`]: s.id }} data-visto={g.sinVer ? '0' : '1'} className="al-fila" onClick={() => (varios ? setAbierto(v => !v) : ver(s))} title={varios ? 'Ver sus valores' : `Verlo en el gráfico de ${s.simbolo}`}
      style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', borderLeft: `3px solid ${g.sinVer ? ROJO : 'transparent'}`, background: g.sinVer ? 'rgba(255,77,109,0.08)' : undefined }}>
      <div style={{ display: 'flex', gap: 7, alignItems: 'baseline' }}>
        {g.sinVer && <span className="al-campana" style={{ fontSize: 12 }}>🔔</span>}
        <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.35, color: 'var(--text)', fontWeight: g.sinVer ? 700 : 400 }}>{g.titulo}{varios ? ` · ${g.texto}` : ''}</span>
        {varios && <span style={{ color: CLARO }}>{abierto ? '▾' : '▸'}</span>}
        {g.sinVer && <button data-visto-aviso={s.id} onClick={(e) => { e.stopPropagation(); onVistos(g.saltos.filter(x => !x.visto).map(x => x.id)) }} title="Marcarlo como visto" style={boton({ color: VERDE, borderColor: VERDE, fontSize: 11 })}>✓ Visto</button>}
      </div>
      <div style={{ fontSize: 12, color: CLARO, marginTop: 2 }}>{hora(g.cuando)}{!varios && g.texto ? ` · ${g.texto}` : ''}</div>
      {varios && abierto && <div data-valores-aviso onClick={e => e.stopPropagation()} style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
        {g.saltos.map(x => <button key={x.id} data-valor-aviso={x.simbolo} onClick={() => ver(x)} title={x.detalle?.titulo || ''} style={boton({ fontSize: 12, color: 'var(--accent)', fontWeight: x.visto ? 400 : 700, borderColor: x.visto ? 'var(--border)' : ROJO })}>{x.simbolo}</button>)}
      </div>}
    </div>)
}

// ── §385: la BANDEJA de la 🔔 de arriba: los últimos avisos de TODOS los valores sin moverte de donde estás; los que no has visto, arriba y
// en rojo. Pulsar uno abre su gráfico con ese aviso marcado y lo da por visto. Se cierra con Esc, con ✕ o pulsando fuera.
export const MAX_BANDEJA = 30
const primeroSinVer = (gs) => [...gs].sort((a, b) => (a.sinVer === b.sinVer ? 0 : a.sinVer ? -1 : 1))
export function BandejaAlertas({ estado, onVer, onGestionar, onCierra }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onCierra() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onCierra])
  const avisos = primeroSinVer(agrupaSaltos(estado.saltos, estado.alertas, estado.grupos)), sinVer = avisos.filter(g => g.sinVer)
  const ec = estado.ultimaPasada !== undefined ? estadoComprobador(estado.ultimaPasada, new Date()) : null
  return <>
    <EstiloAlertas/>
    <div data-bandeja-fondo onClick={onCierra} style={{ position: 'fixed', inset: 0, zIndex: 4000 }}/>
    <div data-bandeja-alertas style={{ position: 'fixed', top: 44, right: 12, width: 420, maxWidth: '94vw', maxHeight: '75vh', display: 'flex', flexDirection: 'column', zIndex: 4001, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 12px 32px rgba(0,0,0,0.5)', fontFamily: MONO }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
        <b style={{ flex: 1, fontSize: 13, color: 'var(--text)' }}>🔔 Avisos{sinVer.length ? <span style={{ color: ROJO }}> · {sinVer.length} sin ver</span> : ''}</b>
        {sinVer.length > 0 && <button data-bandeja-todos onClick={() => estado.vistos({ ids: sinVer.flatMap(g => g.saltos.filter(s => !s.visto).map(s => s.id)) })} style={boton({ color: VERDE, borderColor: VERDE, fontSize: 11 })}>✓ Todos vistos</button>}
        <button data-bandeja-cierra onClick={onCierra} title="Cerrar (Esc)" style={boton()}>✕</button>
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {!avisos.length && <div style={{ padding: 16, fontSize: 12, color: CLARO, textAlign: 'center' }}>Aún no ha saltado ninguna alerta.</div>}
        {avisos.slice(0, MAX_BANDEJA).map(g => <FilaAviso key={g.clave} g={g} dato="bandeja-salto" onSalto={s => onVer(s.simbolo, s)} onVistos={ids => estado.vistos({ ids })}/>)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderTop: '1px solid var(--border)', fontSize: 11 }}>
        <span data-bandeja-comprobador style={{ flex: 1, color: ec?.aviso ? AMARILLO : CLARO }}>{ec ? ec.texto : ''}</span>
        <button data-bandeja-gestionar onClick={onGestionar} style={boton()}>Gestionar tus alertas ›</button>
      </div>
    </div>
  </>
}

// ── §420: la tarjeta sobre el gráfico de la alerta (o el aviso) que has pulsado: qué es y cómo está. ──
export function TarjetaAlerta({ alerta = null, salto = null, ahora = null, grupos = null, arriba = 34, onCerrar }) {
  if (!alerta && !salto) return null
  const f = !salto && alerta.activa ? textoFalta(alerta, ahora) : null
  return (
    <div data-tarjeta-alerta={salto ? 'aviso' : 'alerta'} style={{ position: 'absolute', left: 0, right: 0, top: arriba, zIndex: 13, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <EstiloAlertas/>
      <div style={{ pointerEvents: 'auto', maxWidth: '80%', display: 'flex', alignItems: 'center', gap: 9, background: 'rgba(20,24,32,0.95)', border: '1px solid #ffd166', borderRadius: 7, padding: '6px 10px', fontFamily: MONO, fontSize: 13, color: '#f1f5fa', boxShadow: '0 4px 16px rgba(0,0,0,.5)' }}>
        {salto ? <span style={{ fontSize: 14 }}>🔔</span> : <Punto estado={!alerta.activa ? 'apagada' : enEspera(alerta) ? 'espera' : f?.cerca ? 'cerca' : 'vigilando'}/>}
        <span>
          <b>{salto ? salto.detalle?.titulo || salto.simbolo : resumenAlerta(alerta)}</b>
          <span style={{ display: 'block', fontSize: 12, color: '#aebccd' }}>
            {salto ? `Saltó el ${hora(salto.cuando)}${salto.detalle?.texto ? ` · ${textoSalto(salto)}` : ''}`
              : [alerta.activa ? f?.texto : 'apagada', cuandoSeMira(alerta), alerta.ultimo_salto ? `saltó el ${hora(alerta.ultimo_salto)}` : 'aún no ha saltado'].filter(Boolean).join(' · ')}
          </span>
        </span>
        <button data-cerrar-tarjeta onClick={onCerrar} title="Soltarla" style={boton({ color: '#aebccd', borderColor: '#4a5568' })}>✕</button>
      </div>
    </div>)
}

// ── La pestaña «Alertas» (§220, rehecha en §420: boceto bocetos/alertas-panel.html, opción A «por cercanía») ──
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function PanelAlertas({ simbolo, ahora, estado, onNueva, onEditar, onElegir = null, onElegirSalto = null, elegida = null, estiloLineas = null, onEstiloLineas = null }) {
  const sim = String(simbolo || '').toUpperCase()
  const [fallo, setFallo] = useState(null)
  const [verLineas, setVerLineas] = useState(false)
  const [busca, setBusca] = useState('')
  const todas = estado.alertas || [], grupos = estado.grupos || null, saltos = estado.saltos || []
  const avisos = agrupaSaltos(saltos, todas, grupos), sinVer = avisos.filter(g => g.sinVer)
  // De entrada, «Saltaron» si hay avisos sin ver; si no, «Activas». Elegir una alerta (aquí, en el gráfico o al crearla) lleva a la suya.
  const [mia, setMia] = useState(null)
  const pest = mia || (sinVer.length ? 'saltaron' : 'activas')
  useEffect(() => {
    const a = elegida && todas.find(x => x.id === elegida)
    if (!a) return
    setMia(a.activa ? 'activas' : 'apagadas'); setBusca('')
    const t = setTimeout(() => document.querySelector(`[data-alerta="${elegida}"]`)?.scrollIntoView({ block: 'nearest' }), 30)
    return () => clearTimeout(t)
  }, [elegida])   // eslint-disable-line react-hooks/exhaustive-deps
  const conAviso = new Set(saltos.filter(s => !s.visto).map(s => s.alerta_id))
  const prueba = (pr) => pr.catch(e => setFallo(e.message))
  const precioDe = (s) => (s === sim && typeof ahora === 'number' ? ahora : estado.precios?.[s] ?? null)
  const encaja = (t) => !busca.trim() || sinAcentos(t).includes(sinAcentos(busca.trim()))
  const visibles = todas.filter(a => encaja(`${nombreGrupo(a, grupos)} ${resumenAlerta(a)} ${a.nota || ''}`))
  const { precio, senal } = ordenaPorCercania(visibles, precioDe), apagadas = visibles.filter(a => !a.activa)
  const nActivas = todas.filter(a => a.activa).length
  const fila = (a) => {
    const sen = esAlertaSenal(a), g = esDeGrupo(a)   // §369: la de una señal se cambia desde la señal (Watchlist), no desde aquí
    const f = !g && a.activa ? textoFalta(a, precioDe(a.simbolo)) : null, espera = !g && enEspera(a)
    const hijas = g ? todas.filter(x => x.padre === a.id && x.activa).length : 0, madre = a.padre ? todas.find(x => x.id === a.padre) : null
    const pulsa = () => { if (g) { if (!sen) onEditar(a) } else onElegir?.(a) }
    return (
      <div key={a.id} data-alerta={a.id} data-elegida={elegida === a.id ? '1' : undefined} className="al-fila" tabIndex={0} onClick={e => { if (!e.target.closest('button')) pulsa() }} onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) pulsa() }}
        title={sen ? 'Se cambia en la señal: Watchlist › doble clic en su pastilla' : g ? 'Cambiarla' : `Verla en el gráfico de ${a.simbolo}`}
        style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', opacity: a.activa ? 1 : 0.7, background: elegida === a.id ? 'rgba(255,209,102,0.12)' : undefined, borderLeft: `3px solid ${elegida === a.id ? AMARILLO : 'transparent'}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          {conAviso.has(a.id) ? <span className="al-campana" title="Ha saltado y no lo has visto (pestaña «Saltaron»)" style={{ fontSize: 12, width: 12, marginLeft: -2 }}>🔔</span> : <Punto estado={!a.activa ? 'apagada' : espera ? 'espera' : f?.cerca ? 'cerca' : 'vigilando'}/>}
          <b data-valor-alerta style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--accent)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombreGrupo(a, grupos)}{!g && a.simbolo === sim ? <span style={{ fontWeight: 400, fontSize: 11, color: CLARO }}> · en el gráfico</span> : null}</b>
          {f && <span data-falta style={{ fontSize: 12, fontWeight: 700, color: f.cerca ? '#ff9f43' : 'var(--text)', textAlign: 'right' }}>{f.texto}</span>}
        </div>
        <div data-resumen-alerta title={asiSeLee(a, grupos)} style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--text)', margin: '3px 0 4px 15px' }}>{resumenAlerta(a)}</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, color: CLARO, marginLeft: 15 }}>
          <Pastilla t={pastillaVelas(a)}/>
          <span>{[sen ? 'tras el cierre' : velasAlerta(a) ? 'al cerrar cada vela' : cuandoSeMira(a), sen ? null : g ? (a.regla?.entradaAuto ? `${hijas} ${hijas === 1 ? 'alerta' : 'alertas'} en la entrada ahora` : null) : TEXTO_DESPUES[a.despues], a.caduca ? `hasta el ${fechaEs(a.caduca)}` : null, madre ? `puesta sola por ${nombreGrupo(madre, grupos)}` : null].filter(Boolean).join(' · ')}</span>
          {espera && !a.regla?.espera && <span style={{ color: AMARILLO }}>ya saltó: espera a dejar de cumplirse</span>}
          {!a.activa && a.ultimo_salto ? <span>saltó el {hora(a.ultimo_salto)}</span> : null}
        </div>
        {a.nota && <div style={{ fontSize: 12, color: CLARO, margin: '3px 0 0 15px', fontStyle: 'italic' }}>{a.nota}</div>}
        <div className="al-acc">
          {!sen && <button onClick={() => onEditar(a)} style={boton({ fontSize: 11 })}>Cambiar</button>}
          <button data-pausar-alerta={a.id} onClick={() => prueba(estado.cambiar(a.id, a.activa ? { activa: false } : { activa: true, armada: true }))} title={a.activa ? 'No avisa hasta que la enciendas' : 'Vuelve a vigilar'} style={boton({ fontSize: 11 })}>{a.activa ? 'Pausar' : 'Encender'}</button>
          <button data-borrar-alerta={a.id} onClick={() => prueba(estado.borrar(a.id))} title="Se borra sin preguntar" style={boton({ color: ROJO, fontSize: 11 })}>Borrar</button>
        </div>
      </div>)
  }
  const titulo = (t) => <div style={{ padding: '10px 10px 5px', fontSize: 12, color: CLARO, fontWeight: 600 }}>{t}</div>
  const nada = (t) => <div style={{ padding: '14px 12px', fontSize: 12.5, color: CLARO, lineHeight: 1.5 }}>{t}</div>
  const pestana = (k, t, n, rojo = false) => <button key={k} data-pest-alertas={k} aria-pressed={pest === k} onClick={() => setMia(k)} style={{ flex: '1 0 auto', background: 'transparent', border: 'none', borderBottom: `2px solid ${pest === k ? 'var(--accent)' : 'transparent'}`, color: pest === k ? 'var(--text)' : CLARO, fontFamily: MONO, fontSize: 12, fontWeight: pest === k ? 700 : 400, padding: '8px 4px', cursor: 'pointer', whiteSpace: 'nowrap' }}>{t} {rojo ? <span style={{ background: ROJO, color: '#fff', borderRadius: 8, padding: '0 6px', fontWeight: 700 }}>{n}</span> : n}</button>
  const ec = estado.ultimaPasada !== undefined ? estadoComprobador(estado.ultimaPasada, new Date()) : null
  return (
    <div data-panel-alertas style={{ fontFamily: MONO, height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <EstiloAlertas/>
      {/* §421: la cabecera (pestañas, buscador, «+ Nueva», ⚙ y «?») no se mueve; solo se desplaza la lista. */}
      <div data-cabecera-alertas style={{ flexShrink: 0, borderBottom: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        {pestana('activas', 'Activas', nActivas)}{pestana('saltaron', 'Saltaron', sinVer.length || '', sinVer.length > 0)}{pestana('apagadas', 'Apagadas', todas.length - nActivas)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px' }}>
        {pest !== 'saltaron' ? <span style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <input data-busca-alerta value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar…" aria-label="Buscar en tus alertas" style={{ ...campo, width: '100%', padding: '4px 22px 4px 8px' }}/>
          {busca && <button data-limpia-busca onClick={() => setBusca('')} title="Limpiar" style={{ position: 'absolute', right: 3, top: 3, background: 'transparent', border: 'none', color: CLARO, cursor: 'pointer' }}>✕</button>}
        </span> : <span style={{ flex: 1 }}>{sinVer.length > 1 && <button data-todos-vistos onClick={() => prueba(estado.vistos({ ids: saltos.filter(s => !s.visto).map(s => s.id) }))} style={boton({ color: VERDE, borderColor: VERDE, fontSize: 11 })}>✓ Todos vistos</button>}</span>}
        <button data-nueva-alerta onClick={onNueva} title={`Nueva alerta en ${sim}`} style={boton({ color: '#000', background: 'var(--accent)', borderColor: 'var(--accent)', fontWeight: 700, fontSize: 12, padding: '4px 9px' })} disabled={!estado.disponible}>+ Nueva</button>
        {onEstiloLineas && <button data-ver-lineas aria-expanded={verLineas} onClick={() => setVerLineas(v => !v)} title="Configurar cómo se ven tus alertas en el gráfico: color, grosor y trazo de sus líneas" style={boton({ fontSize: 13, padding: '3px 7px', color: verLineas ? 'var(--accent)' : CLARO, borderColor: verLineas ? 'var(--accent)' : 'var(--border)' })}>⚙</button>}
        <Ayuda texto={AYUDA}/>
      </div>
      {verLineas && onEstiloLineas && estiloLineas && (
        <div data-estilo-lineas style={{ padding: '6px 10px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, color: CLARO }}>
          <div style={{ fontSize: 12, color: 'var(--text)' }}>Cómo se ven tus alertas de precio en el gráfico</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>Color
            {COLORES_LINEAS.map(c => <button key={c} onClick={() => onEstiloLineas({ color: c })} title={c} style={{ width: 16, height: 16, borderRadius: 3, background: c, cursor: 'pointer', border: estiloLineas.color === c ? '2px solid var(--text)' : '1px solid var(--border)', padding: 0 }}/>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>Grosor
            {[1, 2, 3].map(g => <button key={g} onClick={() => onEstiloLineas({ grosor: g })} style={boton({ color: estiloLineas.grosor === g ? 'var(--accent)' : 'var(--text2)', borderColor: estiloLineas.grosor === g ? 'var(--accent)' : 'var(--border)' })}>{g}</button>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>Trazo
            {TRAZOS_LINEAS.map(([v, n, d]) => <button key={v} onClick={() => onEstiloLineas({ trazo: v })} title={n} style={boton({ color: estiloLineas.trazo === v ? 'var(--accent)' : 'var(--text2)', borderColor: estiloLineas.trazo === v ? 'var(--accent)' : 'var(--border)' })}>{d}</button>)}
          </div>
        </div>)}
      {(estado.error || fallo) && <div style={{ padding: '4px 10px', fontSize: 12, color: ROJO }}>⚠ {fallo || estado.error}</div>}
      </div>
      <div data-lista-alertas style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      {pest === 'activas' && <>
        {precio.length > 0 && <>{titulo('Precio · de más cerca a más lejos')}{precio.map(fila)}</>}
        {senal.length > 0 && <>{titulo('Esperan una señal')}{senal.map(fila)}</>}
        {!precio.length && !senal.length && nada(busca.trim() ? 'Ninguna alerta con ese texto.' : 'No tienes alertas activas. Crea una con «+ Nueva» o con doble clic en el gráfico, en el precio que quieras.')}
      </>}
      {pest === 'apagadas' && (apagadas.length ? apagadas.map(fila) : nada(busca.trim() ? 'Ninguna alerta con ese texto.' : 'Ninguna. Aquí quedan las que ya saltaron una vez, las que pausas y las caducadas.'))}
      {pest === 'saltaron' && (avisos.length ? primeroSinVer(avisos).slice(0, 50).map(g => <FilaAviso key={g.clave} g={g} onSalto={onElegirSalto} onVistos={ids => prueba(estado.vistos({ ids }))}/>) : nada('Todavía no ha saltado ninguna.'))}
      </div>
      <div style={{ flexShrink: 0, padding: '6px 10px', borderTop: '1px solid var(--border)' }}>
        <span data-comprobador={ec ? (ec.aviso ? 'aviso' : 'ok') : undefined} title={estado.ultimaPasada ? `La tarea de Windows «TradingSimulator - alertas» mira tus alertas de lunes a viernes de 9:00 a 23:00 cada 5 minutos, aunque la app esté cerrada (con el PC encendido). Última pasada: ${estado.ultimaPasada.texto}` : 'La tarea de Windows «TradingSimulator - alertas» aún no ha apuntado ninguna pasada.'}
          style={{ flex: 1, fontSize: 11, color: ec?.aviso ? AMARILLO : CLARO }}>{ec?.texto || ''}</span>
      </div>
    </div>
  )
}

// ── La ventana «Nueva alerta» ──
const TIPOS_VENTANA = [['toca', 'Toca el precio'], ['cierra', 'Cierra por encima / por debajo'], ['movimiento', 'Se mueve un %'], ['condicion', 'Condición del catálogo'], ['estrategia', 'Señal de una estrategia'], ['patron', 'Un patrón (los de «Oportunidades»)']]
// §387: las estrategias que se pueden elegir: las de tarjetas. §392: también las semanales (se miran al cierre de la semana).
export const esSemanalE = (e) => { try { const p = typeof e.params === 'string' ? JSON.parse(e.params || '{}') : (e.params || {}); return p.intervalo === 'semanal' } catch (_) { return false } }
export const estrategiasParaAlerta = (estrategias) => (estrategias || []).filter(e => e?.definition?.tipo === 'editor')
const gruposEstrategias = (xs) => [{ titulo: 'Velas diarias', estrategias: xs.filter(e => !esSemanalE(e)) }, { titulo: 'Velas semanales (avisa al cierre de la semana)', estrategias: xs.filter(esSemanalE) }].filter(g => g.estrategias.length)
// §418: las velas que se ofrecen en «Cierra» y en una línea, y en la señal de una estrategia.
const VELAS_CIERRE = Object.freeze(['15m', '1h', '4h', 'diario']), VELAS_ESTRATEGIA = Object.freeze(['15m', '1h', '4h', 'diario', 'semanal'])
const AYUDA_VELAS = 'Con qué velas se mira\n\nLa alerta solo mira velas que ya han CERRADO. Con velas pequeñas avisa antes, pero con más falsas alarmas.\nEjemplo: «cierra por encima de 100». A las 16:15 el precio está en 100,30 y a las 16:30 en 99,50; a las 18:30, en 100,60; el día acaba en 99,30.\n• Con 15 min avisa con la vela que cierra a las 16:15.\n• Con 1 h, con la que cierra a las 18:30.\n• Con diarias (D) no avisa: el día cierra por debajo.\nEl aviso llega como mucho unos 5 minutos después de cerrar la vela.'
const campo = { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: MONO, fontSize: 12, padding: '5px 8px', borderRadius: 4 }
const etiqueta = { fontSize: 10, color: '#7a9bc0', marginBottom: 3, display: 'block' }
const aNumero = (t) => { const s = String(t ?? '').trim(); if (!s) return NaN; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : NaN }

// §364: grupos = { listas, vistas } (de useAlertas): con ellos sale «De qué valores» (este valor / una lista / una vista).
const PATRON_DEFECTO = Object.freeze({ setups: SETUPS_PATRON, listas: ['rompe', 'aPunto'], entradaAuto: true })
// §386: la alerta nueva de una lista de la Watchlist o de una vista del screener, ya rellena (la abren el 🔔 del menú de las listas y
// «🔔 Avisarme de esta vista» del screener): avisa de los patrones de «Oportunidades», todos, de los que rompen y los que se ponen a punto.
export const alertaDeGrupo = (ambito, id) => ({ simbolo: null, ambito, ambito_id: String(id), tipo: 'patron', regla: { ...PATRON_DEFECTO, setups: [...PATRON_DEFECTO.setups], listas: [...PATRON_DEFECTO.listas] }, despues: 'cada_vez', activa: true, caduca: null, nota: null })
// §418: velasGrafico = las velas de horas del gráfico desde el que se abre ('15m' | '1h' | '4h'): la alerta nueva sale con ellas.
export function VentanaAlerta({ inicial, ahora, onGuardar, onCerrar, grupos = null, estrategias = [], velasGrafico = null }) {
  const ivGrafico = esHoras(velasGrafico) ? velasGrafico : null
  const elegibles = useMemo(() => estrategiasParaAlerta(estrategias), [estrategias])
  const [textoEst, setTextoEst] = useState(inicial?.regla?.nombre || '')
  const [a, setA] = useState(inicial)
  const g = esDeGrupo(a)
  const simboloValor = useRef(inicial?.simbolo || null)
  const ponAmbito = (ambito) => {
    if (ambito === 'valor') { setA(x => ({ ...x, ambito: 'valor', ambito_id: null, simbolo: simboloValor.current, tipo: 'toca', regla: {}, despues: 'una_vez' })); return }
    const de = ambito === 'lista' ? (grupos?.listas || []) : (grupos?.vistas || [])
    setTextoGrupo(de[0] ? (ambito === 'lista' ? de[0].name : de[0].nombre) : '')
    setA(x => ({ ...x, ambito, ambito_id: de[0] ? String(de[0].id) : null, simbolo: null, tipo: 'patron', regla: { ...PATRON_DEFECTO, setups: [...PATRON_DEFECTO.setups], listas: [...PATRON_DEFECTO.listas] }, despues: 'cada_vez' }))
  }
  const [nivelTxt, setNivelTxt] = useState(inicial?.regla?.nivel != null ? String(inicial.regla.nivel).replace('.', ',') : '')
  const [pctTxt, setPctTxt] = useState(inicial?.regla?.pct != null ? String(inicial.regla.pct).replace('.', ',') : '5')
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState(null)
  const [mas, setMas] = useState(!!(inicial?.caduca || inicial?.nota))   // §420: caducidad y nota, plegadas salvo que ya tengan algo
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-catalogo-alerta]')) { e.stopPropagation(); onCerrar() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onCerrar])
  const editando = !!inicial?.id
  // §418: al elegir 15 min se propone «Una vez al día» (si no has tocado «Después de saltar»); al volver, «Una vez».
  const tocado = useRef(false)
  const despuesDe = (despues, velas) => (editando || tocado.current ? despues : velas === '15m' && despues === 'una_vez' ? 'una_al_dia' : velas !== '15m' && despues === 'una_al_dia' ? 'una_vez' : despues)
  const ponVelas = (k) => setA(x => { const v = esHoras(k) ? k : undefined; return { ...x, despues: despuesDe(x.despues, v), regla: { ...(x.regla || {}), velas: v } } })
  const filaVelas = (valor, solo, onCambia, extra = {}) => (
    <div data-con-que-velas style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
      <span style={{ ...etiqueta, marginBottom: 0 }}>Con qué velas</span>
      <FilaVelas valor={valor} solo={solo} data="velas-alerta" onCambia={onCambia} {...extra}/>
      <Ayuda texto={AYUDA_VELAS}/>
    </div>)
  // La alerta tal como quedaría con lo escrito.
  const final = useMemo(() => {
    const r = a.regla || {}, nivel = aNumero(nivelTxt), pct = aNumero(pctTxt)
    if (r.dibujo != null) return a   // §388: la de un dibujo lleva su nivel y su sentido o lado (los pone la línea)
    if (a.tipo === 'toca') return { ...a, regla: { nivel, sentido: sentidoToca(nivel, ahora) || r.sentido || 'sube' } }
    if (a.tipo === 'cierra') return { ...a, regla: { nivel, lado: r.lado || (Number.isFinite(nivel) && typeof ahora === 'number' && nivel < ahora ? 'debajo' : 'encima'), ...(esHoras(r.velas) ? { velas: r.velas } : {}) } }
    if (a.tipo === 'movimiento') return { ...a, regla: { pct, sentido: r.sentido || 'baja' } }
    return a
  }, [a, nivelTxt, pctTxt, ahora])
  const errores = validaAlerta(final)
  const sinFilas = a.tipo === 'condicion' && !(a.regla?.filas || []).length
  const pon = (cambios) => setA(x => ({ ...x, ...cambios }))
  const ponRegla = (cambios) => setA(x => ({ ...x, regla: { ...(x.regla || {}), ...cambios } }))
  const guarda = async () => {
    if (errores.length) return
    setGuardando(true); setFallo(null)
    try { await onGuardar(final); onCerrar() } catch (e) { setFallo(e.message); setGuardando(false) }
  }
  // §391: lo de los patrones, igual en un valor, una lista o una vista.
  const opcionesPatron = (<>
            <label style={etiqueta}>Avisa de estos patrones (los de «Oportunidades»)</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              {SETUPS_PATRON.map(s => { const on = (a.regla?.setups || []).includes(s); return (
                <label key={s} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text)', cursor: 'pointer' }}>
                  <input type="checkbox" data-setup-alerta={s} checked={on} onChange={() => ponRegla({ setups: on ? a.regla.setups.filter(x => x !== s) : SETUPS_PATRON.filter(x => x === s || (a.regla?.setups || []).includes(x)) })} style={{ margin: 0, width: 'auto' }}/>{SETUPS[s]}
                </label>) })}
            </div>
            <label style={etiqueta}>Cuándo</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              {[['aPunto', 'Se pone a punto'], ['rompe', 'Ha roto hoy']].map(([l, t]) => { const on = (a.regla?.listas || []).includes(l); return (
                <label key={l} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text)', cursor: 'pointer' }}>
                  <input type="checkbox" data-lista-alerta={l} checked={on} onChange={() => ponRegla({ listas: on ? a.regla.listas.filter(x => x !== l) : ['rompe', 'aPunto'].filter(x => x === l || (a.regla?.listas || []).includes(x)) })} style={{ margin: 0, width: 'auto' }}/>{t}
                </label>) })}
            </div>
            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text)', cursor: 'pointer' }}>
              <input type="checkbox" data-entrada-auto checked={!!a.regla?.entradaAuto} onChange={() => ponRegla({ entradaAuto: !a.regla?.entradaAuto })} style={{ margin: 0, width: 'auto' }}/>
              Poner sola una alerta en la orden de entrada de cada «a punto»
            </label>
            {a.ambito === 'vista' && <div style={{ fontSize: 10, color: GRIS, marginTop: 6 }}>Mira los valores que pasan la vista ese día, con los filtros ⚙ que tenga en «Oportunidades».</div>}
  </>)
  // §391: el desplegable de la lista o la vista, con buscador (norma: todo desplegable busca por texto).
  const deGrupoLista = (a.ambito === 'lista' ? grupos?.listas || [] : grupos?.vistas || []).map(x => ({ id: x.id, name: a.ambito === 'lista' ? x.name : x.nombre }))
  const [textoGrupo, setTextoGrupo] = useState(() => deGrupoLista.find(x => String(x.id) === String(inicial?.ambito_id))?.name || '')
  const radio = (valor, actual, texto, onSel) => (
    <label key={valor} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text)', cursor: 'pointer', marginBottom: 3 }}>
      <input type="radio" checked={actual === valor} onChange={() => onSel(valor)} style={{ margin: 0, width: 'auto' }}/>{texto}
    </label>)
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar() }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 990, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div data-ventana-alerta style={{ width: a.tipo === 'condicion' ? 620 : 430, maxWidth: '94vw', maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, fontFamily: MONO, boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{editando ? 'Cambiar alerta' : 'Nueva alerta'} · {g ? nombreGrupo(a, grupos) : a.simbolo}</span>
          <button onClick={onCerrar} style={boton({ fontSize: 13, border: 'none' })}>✕</button>
        </div>
        {grupos && !editando && (
          <div data-ambito-alerta style={{ marginBottom: 10 }}>
            <label style={etiqueta}>De qué valores</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[['valor', simboloValor.current ? `Solo ${simboloValor.current}` : 'Un valor'], ['lista', 'Una lista de la Watchlist'], ['vista', 'Una vista del screener']].map(([v, t]) => (
                <button key={v} data-ambito={v} onClick={() => ponAmbito(v)} disabled={v === 'valor' && !simboloValor.current} style={boton({ fontSize: 11, padding: '4px 8px', color: (a.ambito || 'valor') === v ? '#000' : 'var(--text2)', background: (a.ambito || 'valor') === v ? 'var(--accent)' : 'transparent', borderColor: (a.ambito || 'valor') === v ? 'var(--accent)' : 'var(--border)' })}>{t}</button>))}
            </div>
          </div>)}
        {g && (
          <div data-patron-alerta style={{ marginBottom: 10 }}>
            <label style={etiqueta}>{a.ambito === 'lista' ? 'La lista' : 'La vista'}</label>
            {editando ? <div data-campo="ambito_id" style={{ fontSize: 12, color: 'var(--text)', marginBottom: 10 }}>{deGrupoLista.find(x => String(x.id) === String(a.ambito_id))?.name || '—'}</div>
              : !deGrupoLista.length ? <div data-campo="ambito_id" style={{ fontSize: 12, color: GRIS, marginBottom: 10 }}>{a.ambito === 'lista' ? 'No tienes listas' : 'No tienes vistas'}</div>
              : <BuscadorEstrategia key={a.ambito} grupos={[{ titulo: '', estrategias: deGrupoLista }]} texto={textoGrupo} onTexto={setTextoGrupo} elegida={a.ambito_id} onElige={x => pon({ ambito_id: String(x.id) })} placeholder={a.ambito === 'lista' ? 'Escribe el nombre de una lista…' : 'Escribe el nombre de una vista…'} etiqueta={a.ambito === 'lista' ? 'La lista' : 'La vista'} dato="grupo-alerta" style={{ marginBottom: 10 }}/>}
            {opcionesPatron}
          </div>)}
        {!g && typeof ahora === 'number' && <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 10 }}>Valor ahora: <b style={{ color: 'var(--text)' }}>{fmt(ahora)}</b></div>}
        {!g && <>
        {a.regla?.dibujo != null ? (
          <div data-alerta-dibujo style={{ marginBottom: 10 }}>
            <label style={etiqueta}>Cuándo</label>
            {radio('toca', a.tipo, `El precio TOCA la línea (el máximo o el mínimo ${esHoras(a.regla.velas) ? 'de la vela' : 'del día'} llega a ella)`, v => setA(x => cambiaFormaDibujo(x, v, ahora)))}
            {radio('encima', a.tipo === 'cierra' && a.regla.lado, 'El precio CIERRA POR ENCIMA de la línea', v => setA(x => cambiaFormaDibujo(x, 'cierra', ahora, v)))}
            {radio('debajo', a.tipo === 'cierra' && a.regla.lado, 'El precio CIERRA POR DEBAJO de la línea', v => setA(x => cambiaFormaDibujo(x, 'cierra', ahora, v)))}
            <div style={{ height: 8 }}/>
            {filaVelas(a.regla.velas || 'diario', VELAS_CIERRE, ponVelas)}
            {Number.isFinite(a.regla.nivel) && <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 4 }}>{esHoras(a.regla.velas) ? 'Ahora' : 'Hoy'} la línea está en <b style={{ color: 'var(--text)' }}>{fmt(a.regla.nivel)}</b>, {typeof ahora === 'number' && a.regla.nivel < ahora ? 'por debajo' : 'por encima'} del precio: {a.tipo === 'cierra' ? `avisa si cierra por ${a.regla.lado === 'debajo' ? 'debajo' : 'encima'} de ella${a.regla.espera ? ', pero como ya está a ese lado, espera a que vuelva a cruzarla' : ''}.` : `avisa si el precio ${a.regla.sentido === 'baja' ? 'baja' : 'sube'} hasta tocarla.`}</div>}
            <div style={{ fontSize: 10, color: GRIS, marginTop: 4 }}>La línea cuenta alargada (no espera a la punta que dibujaste) y se mira dónde está cada día. Si la mueves, la sigue{a.tipo === 'cierra' ? ' y el criterio que elijas aquí no cambia' : ''}; si la borras, se apaga.</div>
          </div>) : <>
        <label style={etiqueta}>Cuándo</label>
        <select data-campo="tipo" value={a.tipo} onChange={e => { const t = e.target.value; pon({ tipo: t, regla: t === 'condicion' ? { filas: [] } : t === 'patron' ? { ...PATRON_DEFECTO, setups: [...PATRON_DEFECTO.setups], listas: [...PATRON_DEFECTO.listas] } : t === 'estrategia' ? { avisa: 'las_dos', ...(ivGrafico ? { velas: ivGrafico } : {}) } : t === 'cierra' && ivGrafico ? { velas: ivGrafico } : {}, ...(t === 'estrategia' || t === 'patron' ? { despues: 'cada_vez' } : {}) }) }} style={{ ...campo, width: '100%', marginBottom: 10 }}>
          {TIPOS_VENTANA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        </>}
        {(a.tipo === 'toca' || a.tipo === 'cierra') && a.regla?.dibujo == null && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 10 }}>
            {a.tipo === 'cierra' && (
              <div><label style={etiqueta}>Cierra por</label>
                <select value={final.regla.lado} onChange={e => ponRegla({ lado: e.target.value })} style={campo}>
                  <option value="encima">encima de</option><option value="debajo">debajo de</option>
                </select></div>)}
            <div style={{ flex: 1 }}><label style={etiqueta}>Precio</label>
              <input data-campo="nivel" value={nivelTxt} onChange={e => setNivelTxt(e.target.value)} inputMode="decimal" style={{ ...campo, width: '100%', fontWeight: 700, border: '1px solid var(--accent)' }}/></div>
          </div>)}
        {a.tipo === 'cierra' && a.regla?.dibujo == null && filaVelas(a.regla?.velas || 'diario', VELAS_CIERRE, ponVelas)}
        {a.tipo === 'toca' && a.regla?.dibujo == null && Number.isFinite(final.regla.nivel) && typeof ahora === 'number' && (
          <div style={{ fontSize: 10, color: GRIS, marginTop: -6, marginBottom: 10 }}>
            {final.regla.sentido === 'sube' ? 'Está por encima del precio de ahora: avisará al SUBIR hasta él.' : 'Está por debajo del precio de ahora: avisará al BAJAR hasta él.'} {textoDistancia(distancia(final, ahora))} del precio.
          </div>)}
        {a.tipo === 'movimiento' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 10 }}>
            <div><label style={etiqueta}>Si</label>
              <select value={final.regla.sentido} onChange={e => ponRegla({ sentido: e.target.value })} style={campo}>
                <option value="baja">cae</option><option value="sube">sube</option><option value="ambos">sube o cae</option>
              </select></div>
            <div style={{ width: 90 }}><label style={etiqueta}>un %</label>
              <input data-campo="pct" value={pctTxt} onChange={e => setPctTxt(e.target.value)} inputMode="decimal" style={{ ...campo, width: '100%', fontWeight: 700 }}/></div>
            <span style={{ fontSize: 11, color: 'var(--text2)', paddingBottom: 6 }}>desde el cierre de ayer</span>
          </div>)}
        {a.tipo === 'condicion' && (
          <div style={{ marginBottom: 10 }}>
            <label style={etiqueta}>{velasAlerta(a) ? 'Avisa al cierre de la vela en que se cumpla todo esto' : 'Avisa al cierre del día en que se cumpla todo esto'}</label>
            <FilasAlerta simbolo={a.simbolo} filas={a.regla?.filas || []} conHoras velasNueva={ivGrafico} onCambia={filas => setA(x => ({ ...x, despues: despuesDe(x.despues, velasAlerta({ ...x, regla: { filas } })), regla: { ...(x.regla || {}), filas } }))}/>
          </div>)}
        {a.tipo === 'estrategia' && (
          <div data-estrategia-alerta style={{ marginBottom: 10 }}>
            <label style={etiqueta}>La estrategia (de tarjetas)</label>
            {elegibles.length ? <BuscadorEstrategia grupos={gruposEstrategias(elegibles)} texto={textoEst} onTexto={setTextoEst} elegida={a.regla?.estrategia} onElige={x => ponRegla({ estrategia: x.id, nombre: x.name, velas: ivGrafico || undefined })} etiqueta="La estrategia" dato="estrategia-alerta"/>
              : <div style={{ fontSize: 12, color: GRIS }}>No tienes estrategias de tarjetas.</div>}
            {a.regla?.estrategia != null && !elegibles.some(y => String(y.id) === String(a.regla.estrategia)) && <div data-estrategia-borrada style={{ fontSize: 11, color: ROJO, marginTop: 4 }}>«{a.regla.nombre || 'La estrategia'}» ya no está entre tus estrategias: elige otra.</div>}
            <div data-avisa-alerta style={{ marginTop: 8 }}>
              <span style={etiqueta}>Avisa de</span>
              {radio('las_dos', avisaDe(a.regla), 'La entrada y la salida (compra y venta)', v => ponRegla({ avisa: v }))}
              {radio('entrada', avisaDe(a.regla), 'Solo la entrada (compra)', v => ponRegla({ avisa: v }))}
              {radio('salida', avisaDe(a.regla), 'Solo la salida (venta)', v => ponRegla({ avisa: v }))}
            </div>
            {(() => {   // §399: con qué velas se mira (★ = las suyas por defecto; ámbar = otras). Elegir las suyas guarda «las de la estrategia».
              const est = elegibles.find(y => String(y.id) === String(a.regla?.estrategia))
              if (!est) return null
              const suya = velasPorDefecto(est), usa = a.regla?.velas || suya || 'diario'
              return <div data-velas-alerta style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <span style={{ ...etiqueta, marginBottom: 0 }}>Con qué velas</span>
                <FilaVelas valor={usa} porDefecto={suya} nombre={est.name} solo={VELAS_ESTRATEGIA} data="velas-alerta" onCambia={k => ponRegla({ velas: k === (suya || 'diario') ? undefined : k })}/>
              </div>
            })()}
            <div style={{ fontSize: 10, color: GRIS, marginTop: 4 }}>{esHoras(a.regla?.velas) ? 'Se mira al cierre de cada vela, con la bolsa abierta, y con la estrategia tal como esté guardada en ese momento.' : 'Se mira al cierre, con la estrategia tal como esté guardada ese día. Con velas semanales, al cierre de la semana.'}</div>
          </div>)}
        {a.tipo === 'patron' && <div data-patron-alerta style={{ marginBottom: 10 }}>{opcionesPatron}</div>}
        {a.tipo !== 'patron' && <>
        <label style={etiqueta}>Después de saltar</label>
        <div style={{ marginBottom: 10 }}>
          {radio('una_vez', a.despues, 'Una vez (se apaga)', v => { tocado.current = true; pon({ despues: v }) })}
          {radio('una_al_dia', a.despues, 'Una vez al día', v => { tocado.current = true; pon({ despues: v }) })}
          {radio('cada_vez', a.despues, 'Cada vez que vuelva a pasar', v => { tocado.current = true; pon({ despues: v }) })}
        </div>
        </>}
        </>}
        <button data-mas-opciones aria-expanded={mas} onClick={() => setMas(v => !v)} style={{ background: 'transparent', border: 'none', padding: 0, marginBottom: 10, color: 'var(--accent)', fontFamily: MONO, fontSize: 12, cursor: 'pointer' }}>{mas ? '▾' : '▸'} Más opciones (caducidad y nota)</button>
        {mas && <>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
          <span style={{ ...etiqueta, marginBottom: 0 }}>Caduca</span>
          {radio('nunca', a.caduca ? 'dia' : 'nunca', 'Nunca', () => pon({ caduca: null }))}
          {radio('dia', a.caduca ? 'dia' : 'nunca', 'El día…', () => pon({ caduca: a.caduca || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) }))}
          {a.caduca && <input type="date" value={a.caduca} onChange={e => pon({ caduca: e.target.value || null })} style={campo}/>}
        </div>
        <label style={etiqueta}>Nota (¿por qué la pones?)</label>
        <textarea value={a.nota || ''} onChange={e => pon({ nota: e.target.value.slice(0, 2000) || null })} rows={2} style={{ ...campo, width: '100%', resize: 'vertical', marginBottom: 10 }}/>
        </>}
        <div data-asi-se-lee style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px', fontSize: 11, color: 'var(--text)', lineHeight: 1.5, marginBottom: 10 }}>
          <div style={{ fontSize: 10, color: '#7a9bc0', marginBottom: 3 }}>Así se lee</div>
          {errores.length ? <span style={{ color: GRIS }}>…</span> : asiSeLee(final, grupos)}
        </div>
        {fallo && <div style={{ fontSize: 11, color: ROJO, marginBottom: 8 }}>⚠ {fallo}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span data-falta-algo style={{ flex: 1, fontSize: 12, color: AMARILLO }}>{!errores.length ? '' : sinFilas ? 'Falta añadir una condición.' : (a.tipo === 'toca' || a.tipo === 'cierra') && !nivelTxt.trim() ? 'Falta el precio.' : errores.join(' ')}</span>
          <button onClick={onCerrar} style={boton({ fontSize: 12, padding: '5px 12px' })}>Cancelar</button>
          <button onClick={guarda} disabled={!!errores.length || guardando} style={boton({ fontSize: 12, padding: '5px 12px', color: errores.length ? CLARO : '#000', background: errores.length ? 'var(--bg3)' : 'var(--accent)', borderColor: errores.length ? 'var(--border)' : 'var(--accent)', cursor: errores.length ? 'not-allowed' : 'pointer', fontWeight: 700 })}>
            {guardando ? 'Guardando…' : editando ? 'Guardar' : 'Crear alerta'}
          </button>
        </div>
      </div>
    </div>
  )
}

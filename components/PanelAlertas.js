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
import { validaAlerta, sentidoToca, fmt, esHoras } from '../lib/alertas/motor'
import { velasAlerta } from '../lib/alertas/horas'
import { resumenAlerta, asiSeLee, distancia, textoDistancia, TEXTO_DESPUES, cuandoSeMira, fechaEs, esDeGrupo, nombreGrupo, esAlertaSenal } from '../lib/alertas/pantalla'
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
const VERDE = '#00e5a0', ROJO = '#ff4d6d', AMARILLO = '#ffd166', GRIS = 'var(--text3)'

// activo: false mientras no hay sesión iniciada (no se pide nada: un 401 haría saltar «Tu sesión ha caducado»).
// §363: la última pasada del comprobador (de /api/alertas-estado; se puede pasar leeComprobador para las comprobaciones).
const leeComprobadorDeVerdad = async () => { const r = await fetchConSesion('/api/alertas-estado', {}, (jwt) => (jwt ? { 'x-supa-jwt': jwt } : {})); if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).ultima ?? null }
export function useAlertas({ ctx: ctxProp, activo = true, leeComprobador = leeComprobadorDeVerdad } = {}) {
  const ctx = useMemo(() => (ctxProp !== undefined ? ctxProp : hayConfigSupabase() ? ctxConSesion() : null), [ctxProp])
  const [alertas, setAlertas] = useState([])
  const [saltos, setSaltos] = useState([])
  const [error, setError] = useState(null)
  const [ultimaPasada, setUltimaPasada] = useState(undefined)   // undefined = sin leer; null = nunca
  const [grupos, setGrupos] = useState({ listas: [], vistas: [] })   // §364: tus listas de la Watchlist y tus vistas del screener (nombres)
  const vivo = useRef(true)
  const recarga = useCallback(async () => {
    if (!ctx || !activo) return
    try {
      const [a, s] = await Promise.all([leerAlertas(ctx), leerSaltos(ctx, null, 200)])
      if (!vivo.current) return
      setAlertas(Array.isArray(a) ? a : []); setSaltos(Array.isArray(s) ? s : []); setError(null)
    } catch (e) { if (vivo.current) setError(e.message) }
    try { const u = await leeComprobador?.(); if (vivo.current) setUltimaPasada(u ?? null) } catch (_) {}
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
  const sinVer = saltos.filter(s => !s.visto).length
  useEffect(() => { if (!activo) { setAlertas([]); setSaltos([]); setError(null) } }, [activo])
  return { alertas, saltos, error, sinVer, recarga, guardar, cambiar, borrar, vistos, disponible: !!ctx && activo, ultimaPasada, grupos }
}

const boton = (extra = {}) => ({ background: 'transparent', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--text2)', fontFamily: MONO, fontSize: 10, padding: '2px 6px', cursor: 'pointer', ...extra })
const hora = (ts) => { const d = new Date(ts); if (Number.isNaN(d.getTime())) return ''; const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}` }

const AYUDA = 'Cómo funcionan las alertas\n\n' +
  '• Se miran SOLAS, aunque la app esté cerrada: una tarea de Windows cada 5 minutos, de lunes a viernes de 09:00 a 23:00 (hace falta el PC encendido y la base en marcha).\n' +
  '• Cuando una salta, te llega una notificación de Windows y queda aquí, en «Saltaron», en rojo hasta que pulses «✓ Vista».\n' +
  '• «Toca el precio» mira el máximo y el mínimo del día, no solo el cierre: salta aunque solo toque el precio un momento entre dos pasadas.\n' +
  'Ejemplo: «Toca 100» con el precio a 95; a las 16:42 sube a 100,30 y a las 16:45 ya está en 99,80. La pasada de las 16:45 ve que el máximo del día es 100,30 y avisa.\n' +
  '• «Cierra por encima / por debajo» y «Condición» se miran al cierre del día (pasadas de después de las 22:00) o, si eliges velas de 15 min, 1 h o 4 h, al cierre de cada vela.\n' +
  '• Aquí salen TODAS tus alertas: arriba las del valor del gráfico (con lo que le falta al precio), debajo las de los demás (pulsa el valor para abrir su gráfico).\n' +
  '• 🎯 = alerta de precio (toca, cierra, se mueve un %); ⚡ = alerta técnica (condición del catálogo).\n' +
  '• Las líneas discontinuas del gráfico son tus alertas de precio (su color y grosor, en «Líneas»). Pulsa una (en el gráfico o en esta lista) para elegirla: la puedes mover arrastrándola o con las flechas ↑ ↓ del teclado (cada pulsación, un 0,1 % del precio; con Mayúsculas, un 1 %), Supr la borra y Esc la suelta. Al crear una alerta queda elegida. Pulsar en cualquier otro punto del gráfico vuelve a «Resumen». Doble clic en el gráfico o 🎯 crea una nueva en ese precio.'

// ── §385: la BANDEJA de la 🔔 de arriba (boceto bocetos/alertas-patrones.html, pestaña 4, aceptado el 09/12): los últimos avisos de TODOS
// los valores sin moverte de donde estás; los que no has visto, arriba y en rojo. «Ver» abre el gráfico del valor con su pestaña
// «Alertas» y lo marca como visto; «✓ Todos vistos» los marca todos; «Gestionar tus alertas» abre la pestaña. Abajo, la última pasada
// del comprobador. Se cierra con Esc, con ✕ o pulsando fuera.
export const MAX_BANDEJA = 30
export function BandejaAlertas({ estado, onVer, onGestionar, onCierra }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onCierra() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onCierra])
  const saltos = [...(estado.saltos || [])].sort((a, b) => (a.visto === b.visto ? String(b.cuando).localeCompare(String(a.cuando)) : a.visto ? 1 : -1)).slice(0, MAX_BANDEJA)
  const sinVer = (estado.saltos || []).filter(s => !s.visto)
  const ec = estado.ultimaPasada !== undefined ? estadoComprobador(estado.ultimaPasada, new Date()) : null
  return <>
    <div data-bandeja-fondo onClick={onCierra} style={{ position: 'fixed', inset: 0, zIndex: 4000 }}/>
    <div data-bandeja-alertas style={{ position: 'fixed', top: 44, right: 12, width: 420, maxWidth: '94vw', maxHeight: '75vh', display: 'flex', flexDirection: 'column', zIndex: 4001, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 12px 32px rgba(0,0,0,0.5)', fontFamily: MONO }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
        <b style={{ flex: 1, fontSize: 12, color: 'var(--text)' }}>🔔 Avisos{sinVer.length ? <span style={{ color: ROJO }}> · {sinVer.length} sin ver</span> : ''}</b>
        {sinVer.length > 0 && <button data-bandeja-todos onClick={() => estado.vistos({ ids: sinVer.map(s => s.id) })} style={boton({ color: VERDE, borderColor: VERDE })}>✓ Todos vistos</button>}
        <button data-bandeja-cierra onClick={onCierra} title="Cerrar (Esc)" style={boton()}>✕</button>
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {!saltos.length && <div style={{ padding: 16, fontSize: 11, color: GRIS, textAlign: 'center' }}>Aún no ha saltado ninguna alerta.</div>}
        {saltos.map(s => <div key={s.id} data-bandeja-salto={s.id} data-visto={s.visto ? '1' : '0'} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '6px 10px', borderBottom: '1px solid var(--border)', background: s.visto ? 'transparent' : 'rgba(255,77,109,0.08)' }}>
          <span style={{ fontSize: 10, color: GRIS, minWidth: 74, paddingTop: 1 }}>{hora(s.cuando)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11.5, color: s.visto ? 'var(--text2)' : ROJO, fontWeight: s.visto ? 400 : 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.detalle?.titulo || s.simbolo}</div>
            {s.detalle?.texto && <div style={{ fontSize: 10, color: GRIS }}>{s.detalle.texto}</div>}
          </div>
          <button data-bandeja-ver={s.simbolo} onClick={() => { if (!s.visto) estado.vistos({ ids: [s.id] }); onVer(s.simbolo) }} title={`Abrir el gráfico de ${s.simbolo}${s.visto ? '' : ' (y marcarlo como visto)'}`} style={boton()}>Ver</button>
        </div>)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderTop: '1px solid var(--border)', fontSize: 10 }}>
        <span data-bandeja-comprobador style={{ flex: 1, color: ec?.aviso ? AMARILLO : GRIS }}>{ec ? ec.texto : ''}</span>
        <button data-bandeja-gestionar onClick={onGestionar} style={boton()}>Gestionar tus alertas ›</button>
      </div>
    </div>
  </>
}

// ── La pestaña «Alertas»: TODAS las alertas de la app (§220); las del valor del gráfico, arriba y con lo que les falta ──
export function PanelAlertas({ simbolo, ahora, estado, onNueva, onEditar, onIrAValor = null, onElegir = null, elegida = null, estiloLineas = null, onEstiloLineas = null }) {
  const sim = String(simbolo || '').toUpperCase()
  const [fallo, setFallo] = useState(null)
  const [verLineas, setVerLineas] = useState(false)
  const [verApagadas, setVerApagadas] = useState(false)
  useEffect(() => { if (elegida) document.querySelector(`[data-alerta="${elegida}"]`)?.scrollIntoView({ block: 'nearest' }) }, [elegida])
  const todas = estado.alertas || []
  const deGrupo = todas.filter(esDeGrupo)   // §364: las de una lista o una vista (patrones)
  const deEste = todas.filter(a => !esDeGrupo(a) && a.simbolo === sim && a.activa)
  const otras = todas.filter(a => !esDeGrupo(a) && a.simbolo !== sim && a.activa).sort((x, y) => String(x.simbolo).localeCompare(String(y.simbolo)))
  const apagadas = todas.filter(a => !esDeGrupo(a) && !a.activa)
  const grupos = estado.grupos || null
  const madreDe = (id) => todas.find(x => x.id === id)
  const saltos = estado.saltos || []
  const sinVer = saltos.filter(s => !s.visto), vistos = saltos.filter(s => s.visto)
  const conAviso = new Set(sinVer.map(s => s.alerta_id))   // §223: alertas con un salto sin ver: parpadean también en la lista
  const prueba = (pr) => pr.catch(e => setFallo(e.message))
  const nombreValor = (s) => (onIrAValor && s !== sim
    ? <button onClick={() => onIrAValor(s)} title={`Abrir el gráfico de ${s}`} style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--accent)', fontFamily: MONO, fontSize: 11, fontWeight: 700 }}>{s}</button>
    : <span style={{ color: 'var(--text2)', fontSize: 11, fontWeight: 700 }}>{s}</span>)
  const fila = (a, { conValor }) => {
    const sen = esAlertaSenal(a)   // §369: la de una señal se cambia desde la señal (Watchlist), no desde aquí
    const g = esDeGrupo(a), d = !g && a.simbolo === sim ? distancia(a, ahora) : null, desarmada = !g && a.despues === 'cada_vez' && a.armada === false
    const hijas = g ? todas.filter(x => x.padre === a.id && x.activa).length : 0, madre = a.padre ? madreDe(a.padre) : null
    const baja = a.regla?.sentido === 'baja' || a.regla?.lado === 'debajo'
    return (
      <div key={a.id} data-alerta={a.id} data-elegida={elegida === a.id ? '1' : undefined} onClick={g ? (e) => { if (!sen && !e.target.closest('button')) onEditar(a) } : onElegir ? (e) => { if (!e.target.closest('button')) onElegir(a) } : undefined} title={onElegir ? (a.simbolo === sim ? 'Elegir su línea en el gráfico (↑ ↓ la mueven, Supr la borra)' : `Abrir el gráfico de ${a.simbolo} con esta alerta`) : undefined} style={{ cursor: onElegir ? 'pointer' : 'default', padding: '5px 10px', borderBottom: '1px solid var(--border)', opacity: a.activa ? 1 : 0.55, background: elegida === a.id ? 'rgba(255,209,102,0.12)' : 'transparent', animation: conAviso.has(a.id) ? 'alertaParpadeo 1s ease-in-out infinite alternate' : 'none', borderLeft: elegida === a.id ? '2px solid #ffd166' : '2px solid transparent' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* §222: los iconos de la 🔔 de siempre: 🎯 alerta de precio (toca, cierra, se mueve un %), ⚡ alerta técnica (condición) */}
          <span title={g ? 'Alerta de patrones de una lista o una vista' : a.tipo === 'condicion' || a.tipo === 'estrategia' ? 'Alerta técnica' : `Alerta de precio${a.tipo === 'movimiento' ? '' : baja ? ' · avisa al bajar' : ' · avisa al subir'}`} style={{ width: 18, flexShrink: 0, fontSize: 14, lineHeight: 1 }}>{sen ? '●' : g || a.tipo === 'patron' ? '🔎' : a.tipo === 'condicion' || a.tipo === 'estrategia' ? '⚡' : '🎯'}</span>
          {g ? <span data-grupo-alerta style={{ color: 'var(--accent)', fontSize: 11, fontWeight: 700, flexShrink: 0, maxWidth: '45%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={nombreGrupo(a, grupos)}>{nombreGrupo(a, grupos)}</span> : conValor && nombreValor(a.simbolo)}
          <span data-resumen-alerta style={{ flex: 1, fontSize: 12, color: 'var(--text)', fontWeight: 600, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={asiSeLee(a, grupos)}>{resumenAlerta(a)}</span>
          <button onClick={() => prueba(estado.cambiar(a.id, a.activa ? { activa: false } : { activa: true, armada: true }))} title={a.activa ? 'Apagar (no avisa hasta que la enciendas)' : 'Volver a encender'} style={boton()}>{a.activa ? '⏸' : '↻'}</button>
          <button onClick={() => onEditar(a)} title={sen ? 'Se cambia en la señal: Watchlist › doble clic en su pastilla' : 'Cambiar'} style={boton()} disabled={sen}>✎</button>
          <button data-borrar-alerta={a.id} onClick={() => prueba(estado.borrar(a.id))} title="Borrar la alerta (sin preguntar)" style={boton({ color: ROJO })}>🗑</button>
        </div>
        <div style={{ fontSize: 10, color: GRIS, marginTop: 2, paddingLeft: 18 }}>
          {[d != null ? `${textoDistancia(d)} del precio` : null, sen ? 'tras el cierre' : cuandoSeMira(a), sen ? null : g ? (a.regla?.entradaAuto ? `${hijas} ${hijas === 1 ? 'alerta' : 'alertas'} en la entrada ahora` : null) : TEXTO_DESPUES[a.despues], a.caduca ? `hasta el ${fechaEs(a.caduca)}` : null, madre ? `puesta sola por ${nombreGrupo(madre, grupos)}` : null].filter(Boolean).join(' · ')}
          {desarmada && <span style={{ color: AMARILLO }}> · esperando a que deje de cumplirse</span>}
          {!a.activa && a.ultimo_salto ? <span> · saltó el {hora(a.ultimo_salto)}</span> : null}
        </div>
        {a.nota && <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2, paddingLeft: 18, fontStyle: 'italic' }}>{a.nota}</div>}
      </div>
    )
  }
  const titulo = (t, extra = null) => <div style={{ display: 'flex', alignItems: 'center', padding: '8px 10px 3px', fontSize: 10, color: GRIS, letterSpacing: '0.06em' }}><span style={{ flex: 1 }}>{t}</span>{extra}</div>
  return (
    <div data-panel-alertas style={{ fontFamily: MONO }}>
      {estado.ultimaPasada !== undefined && (() => { const ec = estadoComprobador(estado.ultimaPasada, new Date()); return (
        <div data-comprobador={ec.aviso ? 'aviso' : 'ok'} title={estado.ultimaPasada ? `La tarea de Windows «TradingSimulator - alertas» mira tus alertas de lunes a viernes de 9:00 a 23:00 cada 5 minutos, aunque la app esté cerrada (con el PC encendido). Última pasada: ${estado.ultimaPasada.texto}` : 'La tarea de Windows «TradingSimulator - alertas» aún no ha apuntado ninguna pasada.'}
          style={{ padding: '4px 10px', fontSize: 10, borderBottom: '1px solid var(--border)', color: ec.aviso ? '#ffd166' : 'var(--text3)', background: ec.aviso ? 'rgba(255,209,102,0.10)' : 'transparent' }}>{ec.texto}</div>) })()}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderBottom: '1px solid var(--border)' }}>
        <style>{'@keyframes alertaParpadeo{from{background:rgba(255,77,109,0.28)}to{background:rgba(255,209,102,0.16)}}'}</style>
        <span style={{ flex: 1 }}/>
        <Ayuda texto={AYUDA}/>
        {onEstiloLineas && <button data-ver-lineas onClick={() => setVerLineas(v => !v)} title="Color, grosor y trazo de las líneas de alerta del gráfico" style={boton()}>Líneas {verLineas ? '▴' : '▾'}</button>}
        <button data-nueva-alerta onClick={onNueva} title={`Nueva alerta en ${sim}`} style={boton({ color: 'var(--accent)', borderColor: 'var(--accent)' })} disabled={!estado.disponible}>+ Nueva</button>
      </div>
      {verLineas && onEstiloLineas && estiloLineas && (
        <div data-estilo-lineas style={{ padding: '6px 10px', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 10, color: GRIS }}>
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
      {(estado.error || fallo) && <div style={{ padding: '4px 10px', fontSize: 10, color: ROJO }}>⚠ {fallo || estado.error}</div>}
      {sinVer.length > 0 && <>
        {titulo(<span style={{ color: ROJO, fontWeight: 700 }}>SALTARON · {sinVer.length} SIN VER</span>, sinVer.length > 1 ? <button onClick={() => prueba(estado.vistos({ ids: sinVer.map(s => s.id) }))} style={boton()}>✓ Todas vistas</button> : null)}
        {sinVer.map(s => (
          <div key={s.id} data-salto={s.id} data-sin-ver style={{ padding: '5px 10px', borderBottom: '1px solid var(--border)', animation: 'alertaParpadeo 1s ease-in-out infinite alternate' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span onClick={onIrAValor ? () => onIrAValor(s.simbolo) : undefined} title={onIrAValor ? `Abrir el gráfico de ${s.simbolo}` : ''} style={{ flex: 1, fontSize: 12, color: 'var(--text)', fontWeight: 700, cursor: onIrAValor ? 'pointer' : 'default', minWidth: 0 }}>{s.detalle?.titulo || s.simbolo}</span>
              <button onClick={() => prueba(estado.vistos({ ids: [s.id] }))} title="Marcarla como vista (deja de parpadear)" style={boton({ color: VERDE, borderColor: VERDE })}>✓ Vista</button>
            </div>
            <div style={{ fontSize: 10, color: 'var(--text2)' }}>{hora(s.cuando)}{s.detalle?.texto ? ` · ${s.detalle.texto}` : ''}</div>
          </div>
        ))}
      </>}
      {titulo(`EN ${sim} (${deEste.length})`)}
      {deEste.map(a => fila(a, { conValor: false }))}
      {deGrupo.length > 0 && <>{titulo(`DE LISTAS Y VISTAS (${deGrupo.length})`)}{deGrupo.map(a => fila(a, { conValor: true }))}</>}
      {titulo(`EN OTROS VALORES (${otras.length})`)}
      {!otras.length && <div style={{ padding: '2px 10px 8px', fontSize: 11, color: GRIS }}>Ninguna.</div>}
      {otras.map(a => fila(a, { conValor: true }))}
      {apagadas.length > 0 && titulo(`APAGADAS (${apagadas.length})`, <button data-ver-apagadas onClick={() => setVerApagadas(v => !v)} style={boton()}>{verApagadas ? 'Ocultar ▴' : 'Ver ▾'}</button>)}
      {verApagadas && apagadas.map(a => fila(a, { conValor: true }))}
      {titulo('SALTARON ANTES (YA VISTAS)')}
      {!vistos.length && <div style={{ padding: '2px 10px 10px', fontSize: 10, color: GRIS }}>Todavía ninguna.</div>}
      {vistos.slice(0, 50).map(s => (
        <div key={s.id} data-salto={s.id} style={{ padding: '4px 10px', borderBottom: '1px solid var(--border)', background: s.visto ? 'transparent' : 'rgba(255,77,109,0.08)' }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span onClick={onIrAValor ? () => onIrAValor(s.simbolo) : undefined} title={onIrAValor ? `Abrir el gráfico de ${s.simbolo}` : ''} style={{ flex: 1, fontSize: 11, color: s.visto ? 'var(--text2)' : ROJO, fontWeight: s.visto ? 400 : 700, cursor: onIrAValor ? 'pointer' : 'default' }}>{s.detalle?.titulo || s.simbolo}</span>
            {!s.visto && <button onClick={() => prueba(estado.vistos({ ids: [s.id] }))} style={boton()}>✓ Vista</button>}
          </div>
          <div style={{ fontSize: 10, color: GRIS }}>{hora(s.cuando)}{s.detalle?.texto ? ` · ${s.detalle.texto}` : ''}</div>
        </div>
      ))}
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
            {radio('cierra', a.tipo, 'El precio CIERRA al otro lado de la línea (ruptura confirmada)', v => setA(x => cambiaFormaDibujo(x, v, ahora)))}
            <div style={{ height: 8 }}/>
            {filaVelas(a.regla.velas || 'diario', VELAS_CIERRE, ponVelas)}
            {Number.isFinite(a.regla.nivel) && <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 4 }}>{esHoras(a.regla.velas) ? 'Ahora' : 'Hoy'} la línea está en <b style={{ color: 'var(--text)' }}>{fmt(a.regla.nivel)}</b>, {typeof ahora === 'number' && a.regla.nivel < ahora ? 'por debajo' : 'por encima'} del precio: {a.tipo === 'cierra' ? `avisa si cierra por ${a.regla.lado === 'debajo' ? 'debajo' : 'encima'} de ella.` : `avisa si el precio ${a.regla.sentido === 'baja' ? 'baja' : 'sube'} hasta tocarla.`}</div>}
            <div style={{ fontSize: 10, color: GRIS, marginTop: 4 }}>La línea cuenta alargada (no espera a la punta que dibujaste) y se mira dónde está cada día. Si la mueves, la sigue; si la borras, se apaga.</div>
          </div>) : <>
        <label style={etiqueta}>Cuándo</label>
        <select data-campo="tipo" value={a.tipo} onChange={e => { const t = e.target.value; pon({ tipo: t, regla: t === 'condicion' ? { filas: [] } : t === 'patron' ? { ...PATRON_DEFECTO, setups: [...PATRON_DEFECTO.setups], listas: [...PATRON_DEFECTO.listas] } : (t === 'cierra' || t === 'estrategia') && ivGrafico ? { velas: ivGrafico } : {}, ...(t === 'estrategia' || t === 'patron' ? { despues: 'cada_vez' } : {}) }) }} style={{ ...campo, width: '100%', marginBottom: 10 }}>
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
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
          <span style={{ ...etiqueta, marginBottom: 0 }}>Caduca</span>
          {radio('nunca', a.caduca ? 'dia' : 'nunca', 'Nunca', () => pon({ caduca: null }))}
          {radio('dia', a.caduca ? 'dia' : 'nunca', 'El día…', () => pon({ caduca: a.caduca || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) }))}
          {a.caduca && <input type="date" value={a.caduca} onChange={e => pon({ caduca: e.target.value || null })} style={campo}/>}
        </div>
        <label style={etiqueta}>Nota (¿por qué la pones?)</label>
        <textarea value={a.nota || ''} onChange={e => pon({ nota: e.target.value.slice(0, 2000) || null })} rows={2} style={{ ...campo, width: '100%', resize: 'vertical', marginBottom: 10 }}/>
        <div data-asi-se-lee style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px', fontSize: 11, color: 'var(--text)', lineHeight: 1.5, marginBottom: 10 }}>
          <div style={{ fontSize: 10, color: '#7a9bc0', marginBottom: 3 }}>Así se lee</div>
          {errores.length ? <span style={{ color: GRIS }}>…</span> : asiSeLee(final, grupos)}
        </div>
        {errores.length > 0 && !sinFilas && !((a.tipo === 'toca' || a.tipo === 'cierra') && !nivelTxt.trim()) && <div style={{ fontSize: 11, color: ROJO, marginBottom: 8 }}>{errores.join(' ')}</div>}
        {fallo && <div style={{ fontSize: 11, color: ROJO, marginBottom: 8 }}>⚠ {fallo}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onCerrar} style={boton({ fontSize: 12, padding: '5px 12px' })}>Cancelar</button>
          <button onClick={guarda} disabled={!!errores.length || guardando} style={boton({ fontSize: 12, padding: '5px 12px', color: '#000', background: errores.length ? 'var(--border)' : 'var(--accent)', borderColor: 'var(--accent)', fontWeight: 700 })}>
            {guardando ? 'Guardando…' : editando ? 'Guardar' : 'Crear alerta'}
          </button>
        </div>
      </div>
    </div>
  )
}

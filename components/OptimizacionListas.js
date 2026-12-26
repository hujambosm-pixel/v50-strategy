// components/OptimizacionListas.js — «Optimización», la segunda pestaña de «Validar» (docs/builder.md §446 y §447): el mapa de los números cercanos a
// los de tu estrategia, en una de tus listas enteras; si la app recomienda otros; y si los tuyos son sólidos. El cálculo, en lib/optimizaListas.js.
//   estrategia; lista (de listasParaBuscar); vistas; ajustes; ctx(): sesión; apiFetch; universos: memoria de listas compartida con «Validar».
//   caidaSp: la peor caída del S&P 500 en los 10 años (de las filas de «Validar»), para lo calculado antes de guardarla.
//   selectorLista: el desplegable de la lista (lo pone «Validar»). ocupado: true mientras «Validar» calcula. onMarcha(bool).
//   nombres: los de tus estrategias (para no repetir). onGuardaNueva(definicion, nombre, intervalo): promesa de la estrategia creada { id, name }.
//   onValidar(id): enseña esa estrategia en «¿Funciona en tus listas?».
import { useState, useMemo, useRef, useEffect } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import { FilaVelas } from './BarraGrafico'
import { DESDE, HASTA, intervaloDe } from '../lib/buscador'
import { cargaUniversoBt, estadoUniversoBt } from '../lib/universoBacktesting'
import { numerosDe, conNumeros, mapaDe, recomienda, veredicto, NIVELES, claveDeMapa, leeOptimiza, guardaCelda, borraMapa, calculaCelda, texto, MEJORA_MINIMA } from '../lib/optimizaListas'

const AYUDA_SOLIDA = `Mira qué habría pasado con números casi iguales a los tuyos.

Ejemplo: tu media es de 200 y ganas un 14 % al año. Si con 175 y 225 ganas un 13 % y un 15 %, la idea es sólida. Si con 175 ganas un 4 %, acertaste con el número por casualidad.

AGUANTA: al menos 3 de cada 4 de esos números parecidos ganan al S&P 500, y el del medio conserva dos tercios de tu ventaja.
A MEDIAS: ganan al S&P 500, pero se pierde más de un tercio de la ventaja.
DEPENDE DEL NÚMERO: más de 1 de cada 4 deja de ganar al S&P 500.`
const AYUDA_RECOMIENDA = `La app no elige la cifra más alta, que a menudo es casualidad. Mira cómo le va a cada casilla y también a las que la rodean.

Ejemplo: un 16 % rodeado de 15 y 16 es de fiar. Un 16 % rodeado de 9 y 10 es casi seguro casualidad.

Solo recomienda otros números si:
1) ganan más que los tuyos en 2016–2020 y también en 2021–2025;
2) contando las casillas que los rodean, ganan al menos ${MEJORA_MINIMA} punto más al año que los tuyos;
3) 3 de cada 4 de las que los rodean ganan al S&P 500.

Si lo mejor queda en un borde del mapa, antes calcula más números por ese lado.

OJO: se elige mirando el pasado, así que sus cifras salen algo optimistas. «Recomendada» no quiere decir probada: guárdala y mira su conclusión en «¿Funciona en tus listas?».`
const nu = (x, d = 1) => Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'
// Del rojo (8 puntos por debajo del S&P 500) al verde (8 por encima), pasando por crema. Con texto oscuro en los dos tonos.
export const colorCasilla = (v, sp) => { const t = Math.max(-1, Math.min(1, (v - sp) / 8)); return t < 0 ? `rgb(240,${Math.round(225 + 85 * t)},${Math.round(190 + 40 * t)})` : `rgb(${Math.round(232 - 132 * t)},${Math.round(228 - 8 * t)},${Math.round(190 - 40 * t)})` }

export default function OptimizacionListas({ estrategia, lista, vistas = [], ajustes, ctx, apiFetch, universos, selectorLista = null, caidaSp = null, ocupado = false, onMarcha = () => {}, nombres = [], onGuardaNueva = null, onValidar = null, almacen = null }) {
  const def = estrategia.definition, numeros = useMemo(() => numerosDe(def), [def])
  const [ida, setIda] = useState(null), [idb, setIdb] = useState(''), [iv, setIv] = useState(intervaloDe(estrategia)), [sel, setSel] = useState(null), [marcha, setMarcha] = useState(null), [fallo, setFallo] = useState(null), [n, setN] = useState(0)
  const [nueva, setNueva] = useState(null)   // { nombre, guardando?, fallo?, hecha? }: «Guardar como estrategia nueva»
  const para = useRef(false), vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; para.current = true } }, [])
  const a = numeros.find(x => x.id === ida) || numeros[0], b = numeros.find(x => x.id === idb && x.id !== a?.id) || null
  const guardado = () => almacen || window.localStorage
  const clave = claveDeMapa({ estrategia, lista, intervalo: iv, ajustes })
  const mapa = useMemo(() => { try { return leeOptimiza(guardado()).mapas[clave] || null } catch (_) { return null } }, [clave, n])   // eslint-disable-line
  if (!a) return <div data-sin-numeros style={S.secundario}>Esta estrategia no tiene números que cambiar.</div>
  const res = (c) => mapa?.celdas[c.clave] || null, m = mapaDe(a, b, res), { xs, ys, celdas, nuevas } = m
  const faltan = celdas.filter(c => !res(c)), tuya = celdas.find(c => c.tuya), sp = celdas.map(res).find(r => r?.sp)?.sp?.[2]
  const vecinas = celdas.filter(c => c.vecina), completo = !faltan.some(c => c.tuya || c.vecina), T = res(tuya)
  const v = completo ? veredicto({ tuya: T?.r?.[2], vecinas: vecinas.map(c => res(c)?.r?.[2]), sp }) : null, reco = recomienda(a, b, m, res)
  const parecidas = vecinas.map(c => res(c)?.r?.[2]).filter(Number.isFinite)
  const elegida = celdas.find(c => c.clave === sel) || reco?.celda || tuya, re = res(elegida)
  const corto = (x) => x.nombre.replace(/ \(la de .*\)$/, ''), dice = (c) => `${corto(a)}: ${texto(c.x)}${b ? ` · ${corto(b)}: ${texto(c.y)}` : ''}`
  const nombreNuevo = `${estrategia.name} · ${[[a, elegida.x], [b, elegida.y]].filter(([k, x]) => k && x !== k.valor).map(([k, x]) => `${k.corto} ${texto(x)}`).join(', ') || (iv === 'semanal' ? 'semanales' : 'diarias')}`
  const mira = (c) => { setSel(c); setNueva(null) }

  const cuando = mapa?.cuando ? new Date(mapa.cuando) : null, spd = Number.isFinite(re?.spd?.[2]) ? re.spd[2] : caidaSp
  const calcula = async (deCero = false) => {
    para.current = false; setFallo(null); setSel(null); setNueva(null); onMarcha(true)
    try {
      let hechas = 0; setMarcha({ hechas, total: faltan.length })
      if (deCero) { borraMapa(guardado(), clave); setN(x => x + 1) }
      let simbolos = lista.simbolos, peticion = null
      if (lista.universo !== 'manual') {
        const cu = `${lista.id}|${lista.regla}`
        universos.current[cu] ||= await cargaUniversoBt(lista.universo, { ...ctx(), pideApi: apiFetch, vistas })
        const u = estadoUniversoBt({ universo: lista.universo, datos: universos.current[cu], fromDate: DESDE, toDate: HASTA, estrategias: ['x'] })
        if (!u.activo) throw new Error(u.motivo)
        simbolos = u.universo.simbolos; peticion = u.peticion
      }
      // Lo ya guardado y lo que se va calculando: al acabar una vuelta, el mapa puede pedir más números por un borde (§447).
      const ya = deCero ? {} : { ...(mapa?.celdas || {}) }
      for (;;) {
        // Primero la tuya y las parecidas: así el resultado sale antes.
        const orden = mapaDe(a, b, c => ya[c.clave] || null).celdas.filter(c => !ya[c.clave]).sort((p, q) => (q.tuya ? 2 : q.vecina ? 1 : 0) - (p.tuya ? 2 : p.vecina ? 1 : 0))
        if (!orden.length || para.current) break
        const total = hechas + orden.length, amplia = hechas > 0
        if (vivo.current) setMarcha({ hechas, total, amplia })
        for (const c of orden) {
          if (para.current) break
          const r = await calculaCelda({ estrategia, definicion: conNumeros(def, numeros, c.cambios), intervalo: iv, simbolos, peticion, ajustes, apiFetch })
          ya[c.clave] = r; guardaCelda(guardado(), clave, c.clave, r); hechas++
          if (vivo.current) { setMarcha({ hechas, total, amplia }); setN(x => x + 1) }
        }
      }
    } catch (e) { if (vivo.current) setFallo(e.message) }
    if (vivo.current) setMarcha(null)
    onMarcha(false)
  }
  const guarda = async () => {
    const nombre = nueva.nombre.trim()
    if (!nombre) return setNueva(p => ({ ...p, fallo: 'Ponle un nombre.' }))
    if (nombres.some(x => String(x).trim().toLowerCase() === nombre.toLowerCase())) return setNueva(p => ({ ...p, fallo: 'Ya tienes una estrategia con ese nombre.' }))
    setNueva(p => ({ ...p, guardando: true, fallo: null }))
    try { const f = await onGuardaNueva(conNumeros(def, numeros, elegida.cambios), nombre, iv); if (vivo.current) setNueva({ nombre, hecha: f }) }
    catch (e) { if (vivo.current) setNueva(p => ({ ...p, guardando: false, fallo: `No se ha podido guardar. ${e.message}` })) }
  }

  const desplegable = { ...S.boton, padding: '5px 8px', fontSize: 13, maxWidth: 320 }, quieto = !!marcha || ocupado || !!nueva?.guardando
  const oro = '#ffd166', estrella = { position: 'absolute', top: -13, right: -10, fontSize: 23, lineHeight: 1, color: oro, textShadow: '0 0 3px #000, 0 0 3px #000, 0 0 2px #000', pointerEvents: 'none' }
  const cab = (x, mio, nuevo, k) => <th key={k} style={{ color: mio ? C.amarillo : B.secundario, fontWeight: mio ? 700 : 600, padding: '2px 6px' }}>{x}{nuevo && <span data-anadida style={{ display: 'block', fontSize: 10, fontWeight: 400, color: B.apagado }}>añadida</span>}</th>
  const otra = !elegida.tuya || iv !== intervaloDe(estrategia), hayNuevas = nuevas.x.length + nuevas.y.length > 0
  const celda = { padding: '6px 8px', borderBottom: `1px solid ${B.borde}`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
  const pct = (x) => Number.isFinite(x) ? `${nu(x)} %` : '—'
  const motivo = reco && !reco.celda && (reco.motivo === 'ninguna' ? 'Ninguna otra casilla gana más que la tuya.'
    : <>{dice(reco.mejor)} gana más (<b>{nu(res(reco.mejor).r[2])} %</b>), pero {{ periodos: 'no en los dos periodos.', borde: 'queda en el borde del mapa: no hay números al otro lado con los que comprobarlo.', parecidas: 'con números parecidos no mejora claramente a la tuya.' }[reco.motivo]}</>)
  const avance = marcha && `${marcha.hechas} de ${marcha.total}${marcha.amplia ? ' · lo mejor quedaba en un borde: calculo más números por ese lado' : ''}`
  return (
    <div data-optimizacion={v?.nivel || ''}>
      <div style={{ fontSize: 17, fontWeight: 700, color: B.titulo }}>¿Aguanta si cambio un poco los números?</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '12px 0 16px' }}>
        {selectorLista && <><span style={S.secundario}>Lista</span>{selectorLista}</>}
        <span style={{ ...S.secundario, marginLeft: selectorLista ? 8 : 0 }}>Cambio</span>
        <select data-numero="a" disabled={quieto} value={a.id} onChange={e => { setIda(e.target.value); mira(null) }} style={desplegable}>{numeros.map(x => <option key={x.id} value={x.id}>{x.nombre} · {texto(x.valor)}</option>)}</select>
        {numeros.length > 1 && <><span style={S.secundario}>y</span>
          <select data-numero="b" disabled={quieto} value={b?.id || ''} onChange={e => { setIdb(e.target.value); mira(null) }} style={desplegable}><option value="">nada más</option>{numeros.filter(x => x.id !== a.id).map(x => <option key={x.id} value={x.id}>{x.nombre} · {texto(x.valor)}</option>)}</select></>}
        <span style={{ ...S.secundario, marginLeft: 8 }}>Velas</span>
        <span style={{ display: 'inline-flex', pointerEvents: quieto ? 'none' : undefined, opacity: quieto ? 0.6 : 1 }}><FilaVelas valor={iv} porDefecto={intervaloDe(estrategia)} nombre={estrategia.name} solo={['diario', 'semanal']} data="velas-opt" onCambia={k => { if (!quieto) { setIv(k); mira(null) } }}/></span>
        {marcha ? <><button type="button" data-parar-opt style={S.boton} onClick={() => { para.current = true }}>■ Parar</button><span data-marcha-opt style={S.secundario}>{avance}</span></>
          : faltan.length > 0 && <button type="button" data-calcular-opt disabled={ocupado || !ctx} style={ocupado || !ctx ? S.botonDesactivado : S.botonVerde} onClick={() => calcula()}>▶ Calcular {faltan.length} {faltan.length === 1 ? 'casilla' : 'casillas'}</button>}
      </div>
      {fallo && <div role="status" data-fallo-opt style={{ color: C.amarillo, marginBottom: 10 }}>⚠ No se ha podido calcular. {fallo}</div>}
      <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '3 1 480px', minWidth: 0 }}>
          <div style={{ overflowX: 'auto', padding: 4 }}><table data-mapa-opt style={{ borderCollapse: 'separate', borderSpacing: 10, fontVariantNumeric: 'tabular-nums' }}><tbody>
            <tr><th style={{ color: B.secundario, fontWeight: 600, fontSize: 12, textAlign: 'left', paddingRight: 8, maxWidth: 170 }}>{b ? <>{corto(b)} ↓<br/>{corto(a)} →</> : corto(a)}</th>{xs.map(x => cab(texto(x), x === a.valor, nuevas.x.includes(x), x))}</tr>
            {ys.map(y => <tr key={String(y)}>{y == null ? cab('Al año, %', false, false, 'y') : cab(texto(y), y === b.valor, nuevas.y.includes(y), 'y')}
              {xs.map(x => { const c = celdas.find(o => o.x === x && o.y === y), r = res(c), on = c === elegida, rec = c === reco?.celda
                return <td key={x} data-casilla={`${x}|${y ?? ''}`} data-recomendada={rec ? '' : undefined} tabIndex={0} aria-selected={on} title={r?.error || dice(c)} onClick={() => { if (!nueva?.guardando) mira(c.clave) }} onKeyDown={e => { if (e.key === 'Enter' && !nueva?.guardando) mira(c.clave) }}
                  style={{ position: 'relative', zIndex: rec || c.tuya ? 2 : undefined, minWidth: 66, padding: rec ? '12px 6px 16px' : '14px 6px', textAlign: 'center', borderRadius: 7, cursor: 'pointer', fontSize: 15, fontWeight: on ? 800 : 600, ...(r?.r ? { background: colorCasilla(r.r[2], r.sp[2]), color: '#0d1117' } : { background: B.cabecera, color: B.apagado }),
                    outline: on ? `4px solid ${C.azul}` : 'none', outlineOffset: 2 }}>{r?.r ? nu(r.r[2]) : r?.error ? '✕' : '·'}
                  {c.tuya && <span data-estrella title="Los números de tu estrategia" style={estrella}>★</span>}
                  {rec && <span style={{ position: 'absolute', left: '50%', bottom: -8, transform: 'translateX(-50%)', background: '#1f8a4c', color: '#ffffff', borderRadius: 20, padding: '0 7px', fontSize: 10.5, fontWeight: 700, lineHeight: '17px', whiteSpace: 'nowrap' }}>Recomendada</span>}</td> })}</tr>)}
          </tbody></table></div>
          <div data-leyenda-opt style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', marginTop: 10, fontSize: 13, color: B.texto }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ color: oro, fontSize: 18, lineHeight: 1, textShadow: '0 0 2px #000, 0 0 1px #000' }}>★</span>Tu estrategia</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span style={{ width: 20, height: 16, borderRadius: 4, background: '#cfe0b0', outline: `3px solid ${C.azul}` }}/>La que estás mirando</span></div>
          <div style={{ ...S.apagado, marginTop: 8 }}>Lo que gana al año, en %, de 2016 a 2025.{Number.isFinite(sp) ? ` El S&P 500, un ${nu(sp)} %.` : ''}{hayNuevas ? ' «Añadida»: lo mejor quedaba en un borde, y la app calcula más números por ese lado para comprobarlo.' : ''}</div>
          {cuando && !marcha && <div data-cuando-opt style={{ ...S.apagado, marginTop: 6 }}>Calculado el {cuando.toLocaleDateString('es-ES')} y guardado en este navegador. No caduca: si cambias la regla de la estrategia, los filtros de la vista, el dinero o la comisión, la app te pide calcularlo de nuevo. <button type="button" data-rehacer-opt disabled={quieto || !ctx} style={{ ...S.enlace, fontSize: 13 }} title="Borra este mapa y lo calcula entero otra vez, con los datos de hoy" onClick={() => calcula(true)}>Volver a calcular</button></div>}
        </div>
        <div style={{ flex: '2 1 340px', minWidth: 0 }}>
          {reco && <div data-recomendacion={reco.celda ? 'otra' : 'tuya'} style={{ border: `1px solid ${reco.celda ? C.verde : C.amarillo}`, borderRadius: 9, padding: '10px 14px', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 16, fontWeight: 700, color: B.titulo }}>{reco.celda ? `Recomendada: ${dice(reco.celda)}` : v?.nivel === 'sin' ? 'Ninguna mejora claramente a la tuya' : '★ Quédate con la tuya'}<Ayuda texto={AYUDA_RECOMIENDA} etiqueta="Cómo recomienda la app"/></div>
            {reco.celda ? <>Gana un <b>{nu(res(reco.celda).r[2])} %</b> al año, frente al {nu(T.r[2])} % de la tuya, y mejora en los dos periodos. Con números parecidos gana entre un {nu(reco.entre[0])} % y un {nu(reco.entre[1])} %.
              <div style={{ color: C.amarillo }}>Elegida mirando el pasado: no está demostrada.</div></> : <div>{motivo}</div>}</div>}
          {v ? <div data-veredicto={v.nivel} style={{ marginBottom: 14 }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ color: B.titulo }}>¿Es sólida la tuya?</b><span style={S.chip(NIVELES[v.nivel].chip)}>{NIVELES[v.nivel].nombre}</span><Ayuda texto={AYUDA_SOLIDA} etiqueta="Cómo se mira si es sólida"/></div>
            <div style={{ marginTop: 5 }}>{v.nivel === 'sin' ? 'Con tus números no gana al S&P 500. ' : ''}Si los cambias un poco, ganas entre un <b>{nu(Math.min(...parecidas))} %</b> y un <b>{nu(Math.max(...parecidas))} %</b> al año: {v.ganan === v.total ? 'siempre más que el S&P 500.' : v.ganan ? `más que el S&P 500 en ${v.ganan} de ${v.total} casos.` : 'nunca más que el S&P 500.'}</div></div>
            : <div style={{ ...S.secundario, marginBottom: 14 }}>{marcha ? 'Calculando… el resultado sale en cuanto estén tus números y los parecidos.' : completo ? 'No hay bastantes números parecidos que valgan para sacar una conclusión.' : `Pulsa «Calcular»: son ${faltan.length} ${faltan.length === 1 ? 'casilla' : 'casillas'}, a unos segundos cada una. Lo calculado se guarda en este navegador.`}</div>}
          {re?.r && <div data-detalle-opt style={{ border: `2px solid ${C.azul}`, borderRadius: 9, padding: '10px 14px' }}>
            <div style={S.secundario}>La que estás mirando</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ color: B.titulo }}>{dice(elegida)}</b>{elegida.tuya && <span style={{ color: C.amarillo }}>★ la tuya</span>}{elegida === reco?.celda && <span style={S.chip('supera')}>Recomendada</span>}</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', margin: '4px 0 8px' }}><tbody>
              <tr>{['', 'Esta', '★ La tuya', 'S&P 500'].map(x => <th key={x} style={{ ...celda, color: B.secundario, fontWeight: 600, fontSize: 12 }}>{x}</th>)}</tr>
              {['2016–2020', '2021–2025', 'Los 10 años'].map((x, k) => { const y = T?.r?.[k]; return <tr key={x}><td style={{ ...celda, textAlign: 'left' }}>{x}</td><td style={{ ...celda, fontWeight: 700, color: elegida.tuya || !Number.isFinite(y) ? undefined : re.r[k] > y ? C.verde : C.rojo }}>{pct(re.r[k])}</td><td style={celda}>{pct(y)}</td><td style={{ ...celda, color: B.secundario }}>{pct(re.sp?.[k])}</td></tr> })}
              <tr><td style={{ ...celda, textAlign: 'left' }}>Peor caída</td><td style={celda}>−{pct(re.d[2])}</td><td style={celda}>{T?.d ? `−${pct(T.d[2])}` : '—'}</td><td style={{ ...celda, color: B.secundario }}>{Number.isFinite(spd) ? `−${pct(spd)}` : '—'}</td></tr>
              <tr><td style={{ ...celda, textAlign: 'left' }}>Operaciones</td><td style={celda}>{re.ops}</td><td style={celda}>{T?.ops ?? '—'}</td><td title="Se compra el primer día y se mantiene" style={{ ...celda, color: B.secundario }}>1</td></tr></tbody></table>
            {otra && onGuardaNueva && (nueva?.hecha ? <div data-guardada-opt role="status" style={{ color: C.verde }}>✓ Guardada como «{nueva.hecha.name}». La original no cambia.{onValidar && <> <button type="button" data-validar-nueva style={{ ...S.enlace, fontSize: 13 }} onClick={() => onValidar(nueva.hecha.id)}>Validarla en tus listas ›</button></>}</div>
              : nueva ? <div data-form-nueva><label style={{ display: 'block', color: B.secundario }}>Nombre de la estrategia nueva
                  <input data-nombre-nueva autoFocus disabled={nueva.guardando} value={nueva.nombre} onChange={e => setNueva(p => ({ ...p, nombre: e.target.value, fallo: null }))} onKeyDown={e => { if (e.key === 'Enter') guarda(); if (e.key === 'Escape') { e.stopPropagation(); setNueva(null) } }}
                    style={{ display: 'block', width: '100%', boxSizing: 'border-box', fontFamily: B.letra, fontSize: 14, background: B.fondo, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '7px 9px', margin: '4px 0 8px' }}/></label>
                  {nueva.fallo && <div role="alert" data-fallo-nueva style={{ color: C.rojo, marginBottom: 8 }}>{nueva.fallo}</div>}
                  <div style={{ display: 'flex', gap: 8 }}><button type="button" data-guardar-nueva disabled={nueva.guardando} style={nueva.guardando ? S.botonDesactivado : S.botonVerde} onClick={guarda}>{nueva.guardando ? 'Guardando…' : 'Guardar'}</button><button type="button" disabled={nueva.guardando} style={S.boton} onClick={() => setNueva(null)}>Cancelar</button></div></div>
              : <button type="button" data-nueva-opt style={S.botonVerde} title="Crea una estrategia nueva con estos números. La tuya no cambia." onClick={() => setNueva({ nombre: nombreNuevo })}>Guardar como estrategia nueva</button>)}</div>}
          {re?.error && <div style={{ ...S.secundario, marginTop: 10 }}>{dice(elegida)}: {re.error}</div>}
        </div>
      </div>
    </div>
  )
}

// components/OptimizacionListas.js — «Optimización», dentro de «Validar» (docs/builder.md §446): el mapa de los números cercanos a los de tu
// estrategia, en una de tus listas enteras, y qué dice (aguanta / a medias / depende del número). El cálculo, en lib/optimizaListas.js.
//   estrategia; lista (de listasParaBuscar); vistas; ajustes; ctx(): sesión; apiFetch; universos: memoria de listas compartida con «Validar».
//   ocupado: true mientras «Validar» calcula. onMarcha(bool). onCopia(definicion, nombre, intervalo): abre una copia en el creador, sin guardar.
import { useState, useMemo, useRef, useEffect } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import { DESDE, HASTA, intervaloDe } from '../lib/buscador'
import { cargaUniversoBt, estadoUniversoBt } from '../lib/universoBacktesting'
import { numerosDe, conNumeros, casillas, veredicto, NIVELES, claveDeMapa, leeOptimiza, guardaCelda, calculaCelda, texto } from '../lib/optimizaListas'

const AYUDA = `Cambia un poco los números de tu estrategia y mira qué habría pasado en esta lista, de 2016 a 2025. Es el mismo cálculo que en la tabla de arriba.

Ejemplo: tu media es de 200 y ganas un 14 % al año. Si con 175 y 225 ganas un 13 % y un 15 %, la idea es sólida. Si con 175 ganas un 4 %, acertaste con el número por casualidad.

AGUANTA: al menos 3 de cada 4 números de al lado ganan al S&P 500, y el típico conserva dos tercios de tu ventaja.
A MEDIAS: ganan al S&P 500, pero se pierde más de un tercio de la ventaja.
DEPENDE DEL NÚMERO: más de 1 de cada 4 deja de ganar al S&P 500.

No sirve para buscar el número más alto: el que mejor fue en el pasado suele ir peor después.`
const nu = (x, d = 1) => Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'
// Del rojo (8 puntos por debajo del S&P 500) al verde (8 por encima), pasando por crema. Con texto oscuro en los dos tonos.
export const colorCasilla = (v, sp) => { const t = Math.max(-1, Math.min(1, (v - sp) / 8)); return t < 0 ? `rgb(240,${Math.round(225 + 85 * t)},${Math.round(190 + 40 * t)})` : `rgb(${Math.round(232 - 132 * t)},${Math.round(228 - 8 * t)},${Math.round(190 - 40 * t)})` }

export default function OptimizacionListas({ estrategia, lista, vistas = [], ajustes, ctx, apiFetch, universos, ocupado = false, onMarcha = () => {}, onCopia = null, almacen = null }) {
  const def = estrategia.definition, numeros = useMemo(() => numerosDe(def), [def])
  const [ida, setIda] = useState(null), [idb, setIdb] = useState(''), [iv, setIv] = useState(intervaloDe(estrategia)), [sel, setSel] = useState(''), [marcha, setMarcha] = useState(null), [fallo, setFallo] = useState(null), [n, setN] = useState(0)
  const para = useRef(false), vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; para.current = true } }, [])
  const a = numeros.find(x => x.id === ida) || numeros[0], b = numeros.find(x => x.id === idb && x.id !== a?.id) || null
  const guardado = () => almacen || window.localStorage
  const clave = claveDeMapa({ estrategia, lista, intervalo: iv, ajustes })
  const mapa = useMemo(() => { try { return leeOptimiza(guardado()).mapas[clave] || null } catch (_) { return null } }, [clave, n])   // eslint-disable-line
  if (!a) return null
  const { xs, ys, celdas } = casillas(a, b), res = (c) => mapa?.celdas[c.clave] || null
  const faltan = celdas.filter(c => !res(c)), tuya = celdas.find(c => c.tuya), sp = celdas.map(res).find(r => r?.sp)?.sp?.[2]
  const vecinas = celdas.filter(c => c.vecina), completo = !faltan.some(c => c.tuya || c.vecina)
  const v = completo ? veredicto({ tuya: res(tuya)?.r?.[2], vecinas: vecinas.map(c => res(c)?.r?.[2]), sp }) : null
  const elegida = celdas.find(c => c.clave === sel) || tuya, re = res(elegida)
  const dice = (c) => `${a.nombre.replace(/ \(la de .*\)$/, '')}: ${texto(c.x)}${b ? ` · ${b.nombre.replace(/ \(la de .*\)$/, '')}: ${texto(c.y)}` : ''}`
  const peor = v && vecinas.filter(c => res(c)?.r).reduce((p, q) => res(p).r[2] <= res(q).r[2] ? p : q)

  const calcula = async () => {
    para.current = false; setFallo(null); onMarcha(true)
    // Primero la tuya y las de al lado: así el resultado sale antes.
    const orden = [...faltan].sort((p, q) => (q.tuya ? 2 : q.vecina ? 1 : 0) - (p.tuya ? 2 : p.vecina ? 1 : 0))
    try {
      setMarcha({ hechas: 0, total: orden.length })
      let simbolos = lista.simbolos, peticion = null
      if (lista.universo !== 'manual') {
        const cu = `${lista.id}|${lista.regla}`
        universos.current[cu] ||= await cargaUniversoBt(lista.universo, { ...ctx(), pideApi: apiFetch, vistas })
        const u = estadoUniversoBt({ universo: lista.universo, datos: universos.current[cu], fromDate: DESDE, toDate: HASTA, estrategias: ['x'] })
        if (!u.activo) throw new Error(u.motivo)
        simbolos = u.universo.simbolos; peticion = u.peticion
      }
      for (let k = 0; k < orden.length; k++) {
        if (para.current) break
        const r = await calculaCelda({ estrategia, definicion: conNumeros(def, numeros, orden[k].cambios), intervalo: iv, simbolos, peticion, ajustes, apiFetch })
        guardaCelda(guardado(), clave, orden[k].clave, r)
        if (vivo.current) { setMarcha({ hechas: k + 1, total: orden.length }); setN(x => x + 1) }
      }
    } catch (e) { if (vivo.current) setFallo(e.message) }
    if (vivo.current) setMarcha(null)
    onMarcha(false)
  }
  const desplegable = { ...S.boton, padding: '5px 8px', fontSize: 13, maxWidth: 320 }, quieto = !!marcha || ocupado
  const linea = (color, t) => <div style={{ borderLeft: `4px solid ${color}`, background: B.cabecera, padding: '7px 11px', borderRadius: '0 8px 8px 0', margin: '7px 0' }}>{t}</div>
  const fila = (t, x) => <tr key={t}><td style={{ padding: '5px 0', color: B.secundario }}>{t}</td><td style={{ padding: '5px 0', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{x}</td></tr>
  return (
    <div data-optimizacion={v?.nivel || ''} style={{ ...S.tarjeta, marginTop: 18, padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 17, fontWeight: 700, color: B.titulo }}>Optimización: ¿aguanta si cambio un poco los números?</span><Ayuda texto={AYUDA} etiqueta="Cómo se lee la optimización"/>
        <span style={{ ...S.secundario, marginLeft: 'auto' }}>{lista.nombre}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '12px 0' }}>
        <span style={S.secundario}>Cambio</span>
        <select data-numero="a" disabled={quieto} value={a.id} onChange={e => { setIda(e.target.value); setSel('') }} style={desplegable}>{numeros.map(x => <option key={x.id} value={x.id}>{x.nombre} · {texto(x.valor)}</option>)}</select>
        {numeros.length > 1 && <><span style={S.secundario}>y</span>
          <select data-numero="b" disabled={quieto} value={b?.id || ''} onChange={e => { setIdb(e.target.value); setSel('') }} style={desplegable}><option value="">nada más</option>{numeros.filter(x => x.id !== a.id).map(x => <option key={x.id} value={x.id}>{x.nombre} · {texto(x.valor)}</option>)}</select></>}
        <span style={{ ...S.secundario, marginLeft: 6 }}>Velas</span>
        {[['diario', 'Diarias'], ['semanal', 'Semanales']].map(([k, t]) => <button key={k} type="button" data-velas-opt={k} disabled={quieto} aria-pressed={iv === k} onClick={() => { setIv(k); setSel('') }} title={intervaloDe(estrategia) === k ? 'Las de tu estrategia' : undefined}
          style={{ ...S.boton, padding: '5px 10px', fontSize: 13, ...(iv === k ? { background: B.siguienteFondo, borderColor: C.azul, color: B.titulo } : {}) }}>{t}</button>)}
        {marcha ? <><button type="button" data-parar-opt style={S.boton} onClick={() => { para.current = true }}>■ Parar</button><span data-marcha-opt style={S.secundario}>{marcha.hechas} de {marcha.total}</span></>
          : faltan.length > 0 && <button type="button" data-calcular-opt disabled={ocupado || !ctx} style={ocupado || !ctx ? S.botonDesactivado : S.botonVerde} onClick={calcula}>▶ Calcular {faltan.length} {faltan.length === 1 ? 'casilla' : 'casillas'}</button>}
      </div>
      {fallo && <div role="status" data-fallo-opt style={{ color: C.amarillo, marginBottom: 10 }}>⚠ No se ha podido calcular. {fallo}</div>}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '3 1 480px', minWidth: 0 }}>
          <div style={{ overflowX: 'auto' }}><table data-mapa-opt style={{ borderCollapse: 'separate', borderSpacing: 4, fontVariantNumeric: 'tabular-nums' }}><tbody>
            <tr><th style={{ color: B.secundario, fontWeight: 600, fontSize: 12, textAlign: 'left', paddingRight: 8, maxWidth: 170 }}>{b ? `${b.nombre} ↓ · ${a.nombre} →` : a.nombre}</th>{xs.map(x => <th key={x} style={{ color: x === a.valor ? B.titulo : B.secundario, fontWeight: x === a.valor ? 700 : 600, padding: 4 }}>{texto(x)}</th>)}</tr>
            {ys.map(y => <tr key={String(y)}><th style={{ color: y === b?.valor ? B.titulo : B.secundario, fontWeight: 600, textAlign: 'right', paddingRight: 8 }}>{y == null ? 'Al año, %' : texto(y)}</th>
              {xs.map(x => { const c = celdas.find(o => o.x === x && o.y === y), r = res(c), on = c === elegida
                return <td key={x} data-casilla={`${x}|${y ?? ''}`} tabIndex={0} aria-selected={on} title={r?.error || dice(c)} onClick={() => setSel(c.clave)} onKeyDown={e => { if (e.key === 'Enter') setSel(c.clave) }}
                  style={{ minWidth: 54, padding: '10px 4px', textAlign: 'center', borderRadius: 6, cursor: 'pointer', fontWeight: 600, ...(r?.r ? { background: colorCasilla(r.r[2], r.sp[2]), color: '#0d1117' } : { background: B.cabecera, color: B.apagado }),
                    outline: c.tuya ? `3px solid ${B.titulo}` : c.vecina ? `2px dashed ${C.amarillo}` : 'none', boxShadow: on ? `0 0 0 5px ${C.azul}` : undefined }}>{r?.r ? nu(r.r[2]) : r?.error ? '✕' : '·'}</td> })}</tr>)}
          </tbody></table></div>
          <div style={{ ...S.apagado, marginTop: 8 }}>Lo que gana al año, de 2016 a 2025. Borde continuo: tus números. Borde a rayas: los de al lado, que deciden el resultado. Pulsa una casilla para ver su detalle.</div>
        </div>
        <div style={{ flex: '2 1 320px', minWidth: 0 }}>
          {v ? <div data-veredicto={v.nivel}><span style={{ ...S.chip(NIVELES[v.nivel].chip), fontSize: 14 }}>{NIVELES[v.nivel].nombre}</span><div style={{ margin: '8px 0' }}>{NIVELES[v.nivel].frase}</div>
            {linea(C.azul, <>Con tus números gana un <b>{nu(res(tuya).r[2])} %</b> al año; el S&P 500, un {nu(sp)} %.</>)}
            {linea(v.ganan / v.total >= 0.75 ? C.verde : C.rojo, <><b>{v.ganan} de {v.total}</b> de al lado {v.ganan === 1 ? 'gana' : 'ganan'} al S&P 500.</>)}
            {linea(B.borde, <>El típico de al lado gana un <b>{nu(v.tipica)} %</b>. El peor, un {nu(v.peor)} % ({dice(peor)}).</>)}</div>
            : <div style={S.secundario}>{marcha ? 'Calculando… el resultado sale en cuanto estén tus números y los de al lado.' : completo ? 'No hay bastantes números de al lado que valgan para sacar una conclusión.' : `Pulsa «Calcular»: son ${faltan.length} ${faltan.length === 1 ? 'casilla' : 'casillas'}, a unos segundos cada una.`}</div>}
          {re?.r && <div data-detalle-opt style={{ borderTop: `1px solid ${B.borde}`, marginTop: 12, paddingTop: 10 }}><b>{dice(elegida)}</b>{elegida.tuya && <span style={S.secundario}> · la tuya</span>}
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 4 }}><tbody>{fila('2016–2020', `${nu(re.r[0])} %`)}{fila('2021–2025', `${nu(re.r[1])} %`)}{fila('Los 10 años', <b>{nu(re.r[2])} %</b>)}{fila('Peor caída', `−${nu(re.d[2])} %`)}{fila('Operaciones', re.ops)}</tbody></table>
            {(!elegida.tuya || iv !== intervaloDe(estrategia)) && onCopia && <button type="button" data-copia-opt style={{ ...S.boton, marginTop: 8 }} title="Se abre una copia nueva en el creador, sin guardar: tu estrategia no cambia. Ojo: elegir el número más alto mirando el pasado suele salir peor después."
              onClick={() => onCopia(conNumeros(def, numeros, elegida.cambios), `${estrategia.name} · ${[[a, elegida.x], [b, elegida.y]].filter(([k, x]) => k && x !== k.valor).map(([k, x]) => `${k.corto} ${texto(x)}`).join(', ') || (iv === 'semanal' ? 'semanales' : 'diarias')}`, iv)}>Abrir una copia con estos números</button>}</div>}
          {re?.error && <div style={{ ...S.secundario, marginTop: 10 }}>{dice(elegida)}: {re.error}</div>}
        </div>
      </div>
    </div>
  )
}

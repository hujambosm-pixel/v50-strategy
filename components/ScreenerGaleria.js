// components/ScreenerGaleria.js — §358: la «📚 Galería» de la pestaña «Oportunidades» del screener (boceto bocetos/galeria-setups.html,
// aceptado por Sergi el 09/12). A la izquierda, los patrones (los 3 que busca la app y, en gris, los que vendrán). A la derecha, el patrón
// elegido: qué es, el selector de ejemplo («📖 De libro», con velas inventadas, y los casos reales de las capturas de Sergi), el gráfico
// anotado (el mismo de la ficha) y tres recuadros: por qué sale, entrada y stop con su cuenta, y el volumen. TODO lo marca la regla de la
// app (lib/screener/galeria.js loQueVeLaRegla → lib/screener/oportunidades.js): si la regla no ve un ejemplo que debería, lo dice en rojo.
// Las piezas de «Oportunidades» llegan por props (GraficoAnotado, porQueSale, celdaVolumen) para no importarse en círculo.
import { useState } from 'react'
import { B, S, ROJO, VERDE, AMARILLO } from '../lib/screener/colores'
import { CASOS_REALES, LLEGARAN, PATRONES, casoReal, ejemploDe, loQueVeLaRegla } from '../lib/screener/galeria'

const fmt = (x, d = 2) => x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const pct = (x, d = 1) => x == null || !Number.isFinite(x) ? '—' : fmt(x * 100, d) + ' %'
const fechaCorta = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—'
const VELAS_DESPUES = 20

// El hueco y el volumen de una vela (para explicar por qué un pivote sale o no): hueco sobre el cierre de ayer y volumen ÷ media de 50.
export function huecoYVolumen(velas, t) {
  if (!velas?.[t] || t < 50) return null
  const media = velas.slice(t - 50, t).reduce((a, b) => a + (b.volume || 0), 0) / 50
  return { hueco: velas[t].open / velas[t - 1].close - 1, volRel: media > 0 ? velas[t].volume / media : null }
}
// La fila que se enseña de lo que ve la regla: el día de la ruptura, la de «Han roto hoy»; la víspera, la de «A punto».
const eligeFila = (filas, dia) => filas.find(o => o.lista === (dia === 'antes' ? 'aPunto' : 'rompe')) || filas[0] || null

function Mini({ velas }) {
  const c = velas.map(b => b.close), lo = Math.min(...c), hi = Math.max(...c), W = 220, H = 40
  const pts = c.map((y, i) => `${(i / (c.length - 1) * W).toFixed(1)},${(H - 3 - (y - lo) / (hi - lo || 1) * (H - 6)).toFixed(1)}`).join(' ')
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', width: '100%', height: 40, marginTop: 3 }}><polyline fill="none" stroke={B.enlace} strokeWidth="1.4" points={pts}/></svg>
}

// §409: un caso de hace más de 4 años (los de los 5 años de «Charts» no le dan la historia de antes: la SMA 200, la subida previa…) pide sus
// velas desde 3 años antes de su fecha; los demás usan las de siempre.
export function desdeCaso(fecha, hoy = new Date().toISOString().slice(0, 10)) {
  const d = `${Number(fecha.slice(0, 4)) - 3}${fecha.slice(4)}`
  return d < `${Number(hoy.slice(0, 4)) - 5}${hoy.slice(4)}` ? d : null
}
export default function ScreenerGaleria({ velasDe, GraficoAnotado, porQueSale, celdaVolumen, inicial = null }) {
  const [patron, setPatron] = useState(inicial?.patron || 'base')
  const [ejemplo, setEjemplo] = useState(inicial?.ejemplo ?? 'libro')   // 'libro' o el número del caso real
  const [caso, setCaso] = useState(inicial?.caso || 'si')
  const [dia, setDia] = useState(inicial?.dia || 'rompe')
  const [despues, setDespues] = useState(false)
  const P = PATRONES[patron], reales = CASOS_REALES[patron]
  const elige = (p) => { setPatron(p); setEjemplo('libro'); setCaso('si'); setDia('rompe') }

  // Lo que se enseña: velas, la vela del día (t), lo que ve la regla ese día y si debería verlo.
  let velas = null, t = -1, fila = null, debe = true, porQueNo = null, cargando = false, error = null
  if (ejemplo === 'libro') {
    const ej = ejemploDe(patron, caso)
    t = P.conVispera && dia === 'antes' ? ej.dia - 1 : ej.dia
    velas = ej.velas
    fila = eligeFila(loQueVeLaRegla(velas, t, patron), dia)
    debe = caso === 'si'
    porQueNo = caso === 'no' ? P.no : null
  } else {
    const cr = reales[ejemplo], d = velasDe ? velasDe(cr.simbolo, desdeCaso(cr.fecha)) : null
    debe = cr.sale; porQueNo = cr.porQue
    if (!d || d.cargando) cargando = true
    else if (d.error || !d.velas?.length) error = 'Sin precios guardados de ' + cr.simbolo
    else {
      const x = casoReal(d.velas, cr.fecha, patron)
      if (x.t < 0) error = `No hay vela de ${cr.simbolo} el ${fechaCorta(cr.fecha)}`
      else { velas = d.velas.filter(b => b.date <= cr.fecha || despues); t = x.t; fila = eligeFila(x.filas, 'rompe') }
    }
  }
  const veDia = ejemplo !== 'libro' || !P.conVispera || dia === 'rompe' ? 'rompe' : 'antes'
  const ve = !!fila && (fila.lista === 'rompe' || veDia === 'antes')
  const acierta = ve === debe
  const corte = velas ? (despues ? velas.slice(0, Math.min(velas.length, t + 1 + VELAS_DESPUES)) : velas.slice(0, t + 1)) : null
  const hv = velas && patron === 'pivote' ? huecoYVolumen(velas, t) : null

  const boton = (on, extra = {}) => ({ fontFamily: B.letra, fontSize: 13, padding: '3px 11px', border: 'none', borderRight: `1px solid ${B.borde}`, cursor: 'pointer', background: on ? B.cabecera : 'transparent', color: on ? B.titulo : B.secundario, ...extra })
  const grupo = { display: 'inline-flex', border: `1px solid ${B.borde}`, borderRadius: 6, overflow: 'hidden' }
  const caja = { background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: 6, padding: '8px 10px', fontSize: 13, lineHeight: 1.5 }
  const h3 = { color: B.titulo, fontWeight: 600, marginBottom: 4 }
  const acc = fila && fila.entrada > fila.stop ? Math.floor(100 / (fila.entrada - fila.stop)) : null
  const cv = fila ? celdaVolumen(fila) : null

  return (
    <div data-galeria style={{ display: 'grid', gridTemplateColumns: '250px 1fr', gap: 12, padding: '4px 12px 12px', alignItems: 'start' }}>
      <div data-galeria-lista>
        <div style={{ color: B.apagado, fontSize: 11, letterSpacing: 1, margin: '4px 0 6px' }}>LOS QUE BUSCA LA APP</div>
        {Object.keys(PATRONES).map(k => (
          <div key={k} data-patron={k} data-on={k === patron ? '1' : '0'} onClick={() => elige(k)} style={{ cursor: 'pointer', border: `1px solid ${k === patron ? B.selBorde : B.borde}`, background: k === patron ? B.sel : B.tarjeta, borderRadius: 6, padding: '6px 8px', marginBottom: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b style={{ color: B.titulo }}>{PATRONES[k].nombre}</b><span style={{ color: VERDE, fontSize: 11 }}>✓ en Oportunidades</span></div>
            <Mini velas={ejemploDe(k, 'si').velas.slice(k === 'taza' ? 95 : k === 'bandera' ? 70 : k === 'retroceso' ? 255 : k === 'triangulo' ? 130 : 40, ejemploDe(k, 'si').dia + 1)}/>
          </div>))}
        <div style={{ color: B.apagado, fontSize: 11, letterSpacing: 1, margin: '10px 0 6px' }}>LLEGARÁN (UNO A UNO)</div>
        {LLEGARAN.map(([n, q]) => (
          <div key={n} data-llegara style={{ border: `1px solid ${B.borde}`, borderRadius: 6, padding: '5px 8px', marginBottom: 5, opacity: 0.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><b style={{ color: B.titulo }}>{n}</b><span style={{ color: B.apagado, fontSize: 11 }}>llegará</span></div>
            {q && <div style={{ color: B.apagado, fontSize: 11 }}>{q}</div>}
          </div>))}
      </div>

      <div data-galeria-patron={patron}>
        <div style={{ fontSize: 18, color: B.titulo, fontWeight: 600, margin: '2px 0' }}>{P.nombre}</div>
        <div data-que-es style={{ color: B.secundario, fontSize: 13, maxWidth: 950, marginBottom: 8 }}>{P.queEs}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ color: B.secundario, fontSize: 13 }}>Ejemplo:</span>
          <button data-ejemplo="libro" onClick={() => setEjemplo('libro')} style={{ ...S.boton, padding: '2px 10px', fontSize: 13, ...(ejemplo === 'libro' ? { borderColor: B.selBorde, color: B.titulo } : {}) }}>📖 De libro</button>
          {reales.map((c, i) => (
            <button key={c.simbolo + c.fecha} data-ejemplo={i} onClick={() => setEjemplo(i)} title={c.sale ? `${c.simbolo} el ${fechaCorta(c.fecha)}: debe salir` : `${c.simbolo} el ${fechaCorta(c.fecha)}: NO debe salir. ${c.porQue}`}
              style={{ ...S.boton, padding: '2px 10px', fontSize: 13, ...(ejemplo === i ? { borderColor: B.selBorde, color: B.titulo } : {}) }}>
              <span style={{ color: c.sale ? VERDE : ROJO }}>{c.sale ? '✓' : '✕'}</span> {c.simbolo} {fechaCorta(c.fecha).slice(0, 5)}</button>))}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          {ejemplo === 'libro' && <span style={grupo}>
            <button data-caso="si" onClick={() => setCaso('si')} style={boton(caso === 'si')}>✓ Debe salir</button>
            <button data-caso="no" onClick={() => setCaso('no')} style={boton(caso === 'no', { borderRight: 'none' })}>✕ No debe salir</button></span>}
          {ejemplo === 'libro' && P.conVispera && <span style={grupo}>
            <button data-dia="antes" onClick={() => setDia('antes')} style={boton(dia === 'antes')}>La víspera (a punto)</button>
            <button data-dia="rompe" onClick={() => setDia('rompe')} style={boton(dia === 'rompe', { borderRight: 'none' })}>El día que rompe</button></span>}
          <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer', color: B.secundario, fontSize: 13, flexDirection: 'row' }}>
            <input type="checkbox" data-despues checked={despues} onChange={ev => setDespues(ev.target.checked)}/>Ver también lo que pasó después</label>
          {ejemplo === 'libro' && <span style={{ color: B.apagado, fontSize: 12 }}>Velas inventadas: siempre las mismas</span>}
        </div>

        <div data-veredicto={acierta ? 'bien' : 'mal'} style={{ fontSize: 13, marginBottom: 6, color: cargando || error ? B.secundario : acierta ? VERDE : ROJO }}>
          {cargando ? 'Cargando los precios…' : error ? error
            : ve ? `✓ La regla de la app lo marca ese día (${fechaCorta(velas[t].date)}) como «${fila.lista === 'rompe' ? 'Han roto hoy' : 'A punto'}»${debe ? '' : ' — y NO debería: algo falla en la regla'}.`
              : debe ? `✕ La regla de la app NO lo ve ese día (${fechaCorta(velas[t].date)}), y debería: algo falla en la regla.` : `✓ La regla de la app no lo marca ese día (${fechaCorta(velas[t].date)}), como debe.`}
        </div>
        <div data-galeria-grafico style={{ background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: 6, padding: 6 }}>
          {corte ? <GraficoAnotado o={fila} d={{ velas: corte }} medida="ficha"/> : <div style={{ color: B.apagado, padding: 40, textAlign: 'center', fontSize: 13 }}>{error || 'Cargando el gráfico…'}</div>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 10 }}>
          <div data-recuadro="porque" style={caja}><div style={h3}>{fila ? 'Por qué sale' : 'Por qué no sale'}</div>
            {fila ? porQueSale(fila) : porQueNo || '—'}
            {hv && <div style={{ color: B.secundario, marginTop: 4 }}>Ese día: hueco de {pct(hv.hueco)} (mín. 3 %) · volumen ×{fmt(hv.volRel, 1)} lo normal (mín. ×2,5).</div>}</div>
          <div data-recuadro="entrada" style={caja}><div style={h3}>Entrada y stop</div>
            {fila ? <>{fila.lista === 'rompe' ? 'Entrada' : 'Orden de compra para mañana en'} <b style={{ color: VERDE }}>{fmt(fila.entrada)}</b>
              {fila.lista === 'rompe' && fila.hueco === true ? ' (abrió por encima del techo: se compra a la apertura)' : patron === 'pivote' ? ' (el cierre del día)' : patron === 'base' ? ' (el techo de la caja)' : patron === 'bandera' ? ' (la línea de arriba de la bandera)' : patron === 'retroceso' ? ' (el máximo de la vela de la señal)' : patron === 'triangulo' || patron === 'estructura' || patron === 'plana' || patron === 'vcp' ? ' (el máximo de la vela de la señal, bajado con cada vela de máximo más bajo)' : ' (el techo del asa)'}.<br/>
              Stop <b style={{ color: ROJO }}>{fmt(fila.stop)}</b> ({patron === 'pivote' ? 'el mínimo del día' : patron === 'taza' ? 'el suelo del asa' : patron === 'bandera' ? 'el mínimo de la bandera' : patron === 'retroceso' ? 'el mínimo de la vela de la señal' : patron === 'triangulo' ? 'el último mínimo apoyado en la línea de abajo' : patron === 'estructura' ? 'el mínimo más alto' : patron === 'plana' ? 'el mínimo de las 10 últimas velas de la base' : patron === 'vcp' ? 'el mínimo de la última contracción' : 'el suelo de la caja'}).<br/>
              Riesgo: ({fmt(fila.entrada)} − {fmt(fila.stop)}) ÷ {fmt(fila.entrada)} = <b>{pct(fila.riesgo)}</b>.
              {acc != null && <div style={{ color: B.secundario, marginTop: 4 }}>Ej.: arriesgando 100 € → 100 ÷ {fmt(fila.entrada - fila.stop)} = {acc} acciones ({fmt(acc * fila.entrada, 0)} €).</div>}</>
              : <span style={{ color: B.apagado }}>— (no sale: no hay orden)</span>}</div>
          <div data-recuadro="volumen" style={caja}><div style={h3}>Volumen</div>
            {fila?.vol ? <>
              {fila.vol.ruptura != null ? <div>Día de la ruptura: <b style={{ color: cv?.color }}>×{fmt(fila.vol.ruptura, 1)}</b> la media de 50 velas{fila.vol.ruptura >= 1.5 ? ' ✓ fuerte' : ''}</div> : <div>Aún no ha roto: el volumen de la ruptura se verá mañana.</div>}
              {fila.vol.sequia != null && <div>Dentro de la {patron === 'taza' ? 'asa' : patron === 'bandera' ? 'bandera' : 'caja'}: <b>×{fmt(fila.vol.sequia, 2)}</b> de lo normal{fila.vol.sequia < 1 ? ' ✓ se ha secado' : ''}</div>}
              {fila.vol.ud != null && <div>Días que suben ÷ días que bajan (50 velas): <b>×{fmt(fila.vol.ud, 1)}</b></div>}</>
              : <span style={{ color: B.apagado }}>—</span>}</div>
        </div>
        <div style={{ color: B.apagado, fontSize: 12, marginTop: 8 }}>🧪 Cada ejemplo es también una prueba automática: si un cambio de la app hace que la regla deje de ver un ejemplo (o vea uno que no debe), salta en las comprobaciones.</div>
        {!acierta && !cargando && !error && <div style={{ color: AMARILLO, fontSize: 12, marginTop: 4 }}>Avísame si ves esto: la regla y el ejemplo no coinciden.</div>}
      </div>
    </div>)
}

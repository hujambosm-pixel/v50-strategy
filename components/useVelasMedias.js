// components/useVelasMedias.js — pide las velas de las medias que van en una temporalidad distinta de la del gráfico (§458).
import { useEffect, useState } from 'react'
import { apiFetch } from './backtesting/comun'
import { velasParaVer } from '../lib/velasHoras'
import { temporalidadesQueFaltan } from '../lib/mediasVelas'
import { semanalesDesdeDiarias } from '../lib/velasSemanales'
import { mensualesDesdeDiarias } from '../lib/velasHoras'

const VIGENCIA = 10 * 60000, cache = new Map()
function pide(simbolo, tf) {
  const deHoras = tf === '15m' || tf === '1h' || tf === '4h'
  const url = deHoras ? `/api/velas-horas?simbolo=${encodeURIComponent(simbolo)}&intervalo=${tf}` : `/api/velas?simbolo=${encodeURIComponent(simbolo)}`
  let c = cache.get(url)
  if (!c || Date.now() - c.cuando > VIGENCIA) {
    c = { cuando: Date.now(), p: apiFetch(url).then(r => (r.ok ? r.json() : null)).then(j => j?.velas || []).catch(() => []) }
    c.p.then(v => { if (!v.length) cache.delete(url) })
    cache.set(url, c)
  }
  return c.p.then(v => (deHoras ? velasParaVer(v, tf) : tf === 'semanal' ? semanalesDesdeDiarias(v) : tf === 'mensual' ? mensualesDesdeDiarias(v) : v))
}

// → { simbolo, velas: { '1h': [...], diario: [...] } } o null mientras no hay nada que pedir.
export default function useVelasMedias(simbolo, indicadores, data) {
  const [estado, setEstado] = useState(null)
  const faltan = simbolo ? temporalidadesQueFaltan(indicadores, data).join(',') : ''
  useEffect(() => {
    if (!faltan) return
    let vivo = true
    const tfs = faltan.split(',')
    Promise.all(tfs.map(tf => pide(simbolo, tf))).then(vs => {
      if (vivo) setEstado({ simbolo, velas: Object.fromEntries(tfs.map((tf, i) => [tf, vs[i]])) })
    })
    return () => { vivo = false }
  }, [simbolo, faltan])
  return faltan && estado?.simbolo === simbolo ? estado : null
}

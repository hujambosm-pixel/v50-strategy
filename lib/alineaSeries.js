// lib/alineaSeries.js — alinear una serie externa (un índice, otro ticker) con las fechas del activo, para los filtros del
// backtest (lib/filtros.js). Había DOS copias idénticas, en lib/backtestActivo.js y en pages/api/multibacktest.js (que
// también usa pages/api/asset-detail.js); desde V9.1008 viven aquí, movidas tal cual (docs/catalogo-condiciones.md, commit 8).

// ── Align external close series to asset dates with forward-fill (for market filters) ──
export function buildAlignedCloses(externalData, assetDates) {
  if (!externalData?.length) return assetDates.map(()=>null)
  const closeMap = {}
  externalData.forEach(d => { closeMap[d.date] = d.close })
  const aligned = []
  let last = null
  for (const date of assetDates) {
    if (closeMap[date] != null) last = closeMap[date]
    aligned.push(last)
  }
  return aligned
}

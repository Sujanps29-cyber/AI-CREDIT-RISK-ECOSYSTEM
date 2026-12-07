import { useEffect, useRef } from 'react'

// Six stylized dark-obsidian engraved currency plates (cinematic intaglio, non-photorealistic)
const CURRENCY_SPECS = [
  {
    id: 'INR_500',
    symbol: '₹',
    denom: '500',
    title: 'FIVE HUNDRED RUPEES',
    issuer: 'BHARAT RESERVE · SERIES INK',
    paperA: '#13161b',
    paperB: '#1c2028',
    inkLine: 'rgba(186, 197, 214, 0.30)',
    inkStrong: 'rgba(219, 226, 238, 0.56)',
    foilA: '#e4be73',
    foilB: '#1dc790',
    threadCol: '#1ac28a',
    motif: 'fort',
  },
  {
    id: 'INR_2000',
    symbol: '₹',
    denom: '2000',
    title: 'TWO THOUSAND RUPEES',
    issuer: 'SOVEREIGN ARCHIVE · MANGALYAAN',
    paperA: '#191119',
    paperB: '#261724',
    inkLine: 'rgba(218, 152, 194, 0.30)',
    inkStrong: 'rgba(242, 188, 222, 0.56)',
    foilA: '#ecc476',
    foilB: '#d96ca8',
    threadCol: '#d96ca8',
    motif: 'orbit',
  },
  {
    id: 'USD_100',
    symbol: '$',
    denom: '100',
    title: 'ONE HUNDRED DOLLARS',
    issuer: 'FEDERAL NOTE · MACRO INTAGLIO',
    paperA: '#111813',
    paperB: '#1a251d',
    inkLine: 'rgba(176, 202, 179, 0.32)',
    inkStrong: 'rgba(218, 236, 219, 0.58)',
    foilA: '#d9c27c',
    foilB: '#5da6e8',
    threadCol: '#4c9ce6',
    motif: 'portrait',
  },
  {
    id: 'EUR_500',
    symbol: '€',
    denom: '500',
    title: 'FIVE HUNDRED EURO',
    issuer: 'EUROSYSTEM · ARCHITECTURAL',
    paperA: '#14111f',
    paperB: '#1e1930',
    inkLine: 'rgba(182, 168, 224, 0.30)',
    inkStrong: 'rgba(216, 206, 246, 0.56)',
    foilA: '#6ab6f5',
    foilB: '#d9b56e',
    threadCol: '#70a8f2',
    motif: 'bridge',
  },
  {
    id: 'GBP_50',
    symbol: '£',
    denom: '50',
    title: 'FIFTY POUNDS STERLING',
    issuer: 'STERLING LEDGER · SERIES II',
    paperA: '#1b1213',
    paperB: '#291a1c',
    inkLine: 'rgba(222, 168, 154, 0.30)',
    inkStrong: 'rgba(242, 199, 184, 0.56)',
    foilA: '#e8c477',
    foilB: '#df786c',
    threadCol: '#df786c',
    motif: 'crest',
  },
  {
    id: 'JPY_10000',
    symbol: '¥',
    denom: '10000',
    title: 'TEN THOUSAND YEN',
    issuer: 'NIPPON TREASURY · ROSETTE',
    paperA: '#11161e',
    paperB: '#19222e',
    inkLine: 'rgba(166, 195, 218, 0.30)',
    inkStrong: 'rgba(208, 228, 244, 0.56)',
    foilA: '#e7be6f',
    foilB: '#56c2a8',
    threadCol: '#e7be6f',
    motif: 'kiku',
  },
]

const EFFECT_MODES = ['macroCorner', 'obliqueWave', 'horizonDrift', 'foilSweep']

const PLATE_W = 860
const PLATE_H = 400

function drawGuillocheRosette(ctx, cx, cy, rOuter, rInner, petals, steps, strokeStyle, lineWidth) {
  ctx.save()
  ctx.strokeStyle = strokeStyle
  ctx.lineWidth = lineWidth
  ctx.beginPath()
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2
    const wave = Math.cos(t * petals) * (rOuter - rInner) * 0.5
    const r = (rOuter + rInner) * 0.5 + wave
    const x = cx + Math.cos(t) * r + Math.cos(t * 2) * 3
    const y = cy + Math.sin(t) * r + Math.sin(t * 2) * 3
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawEngravedMotif(ctx, spec, cx, cy) {
  ctx.save()
  // Soft reserve medallion
  const medGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 138)
  medGrad.addColorStop(0, 'rgba(255, 255, 255, 0.06)')
  medGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.02)')
  medGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = medGrad
  ctx.beginPath()
  ctx.ellipse(cx, cy, 148, 128, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = spec.inkStrong
  if (spec.motif === 'portrait') {
    // Macro intaglio line-engraved classical bust silhouette (inspired by reference video)
    for (let row = -102; row <= 102; row += 4) {
      const y = cy + row
      const headMask = Math.exp(-Math.pow((row + 18) / 56, 2)) * 58
      const shoulderMask = row > 22 ? Math.min(108, (row - 12) * 1.15) : 0
      const halfW = Math.max(headMask, shoulderMask)
      if (halfW < 10) continue
      ctx.lineWidth = row % 8 === 0 ? 1.55 : 0.95
      ctx.beginPath()
      for (let x = -halfW; x <= halfW; x += 6) {
        const contour = Math.sin(x * 0.09 + row * 0.04) * 2.2
        const px = cx + x
        const py = y + contour
        if (x === -halfW) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
    }
    drawGuillocheRosette(ctx, cx, cy, 136, 114, 24, 280, spec.inkLine, 0.95)
  } else if (spec.motif === 'fort') {
    // Red Fort / Sovereign Bastion & Chakra mandala in fine architectural hatching
    drawGuillocheRosette(ctx, cx - 44, cy - 18, 66, 26, 24, 220, spec.inkLine, 1.0)
    ctx.lineWidth = 1.35
    const baseY = cy + 64
    ctx.beginPath()
    ctx.moveTo(cx - 118, baseY)
    ctx.lineTo(cx + 118, baseY)
    for (let b = -96; b <= 96; b += 32) {
      ctx.moveTo(cx + b, baseY)
      ctx.lineTo(cx + b, baseY - 58 - (b === 0 ? 28 : 0))
      ctx.arc(cx + b + 14, baseY - 58 - (b === 0 ? 28 : 0), 14, Math.PI, 0)
    }
    ctx.stroke()
    for (let row = 18; row <= 62; row += 5) {
      ctx.beginPath()
      ctx.moveTo(cx - 112, cy + row)
      ctx.lineTo(cx + 112, cy + row)
      ctx.strokeStyle = spec.inkLine
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
  } else if (spec.motif === 'orbit') {
    // Orbital Mangalyaan planetary ellipse & engraved spirograph
    drawGuillocheRosette(ctx, cx, cy, 118, 86, 18, 220, spec.inkLine, 1.0)
    ctx.lineWidth = 1.45
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, 118 - ring * 18, 42 - ring * 8, -0.35 + ring * 0.24, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, 34, 0, Math.PI * 2)
    ctx.stroke()
  } else if (spec.motif === 'bridge') {
    // Engraved neoclassical suspension arch span
    drawGuillocheRosette(ctx, cx, cy - 12, 126, 102, 20, 220, spec.inkLine, 0.9)
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(cx - 120, cy + 48)
    ctx.lineTo(cx + 120, cy + 48)
    for (let arch = -80; arch <= 80; arch += 80) {
      ctx.moveTo(cx + arch - 38, cy + 48)
      ctx.quadraticCurveTo(cx + arch, cy - 42, cx + arch + 38, cy + 48)
    }
    ctx.stroke()
  } else if (spec.motif === 'crest') {
    // Sovereign crown guilloche crest
    drawGuillocheRosette(ctx, cx, cy, 124, 72, 16, 260, spec.inkStrong, 1.1)
    drawGuillocheRosette(ctx, cx, cy, 88, 36, 12, 180, spec.foilA + '66', 1.0)
  } else {
    // Chrysanthemum Kiku 16-petal seal + ink mountain ridge lines
    drawGuillocheRosette(ctx, cx, cy - 8, 116, 46, 16, 260, spec.inkStrong, 1.15)
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath()
      ctx.moveTo(cx - 126, cy + 44 + k * 7)
      ctx.quadraticCurveTo(cx - 24, cy + 8 + k * 5, cx + 126, cy + 46 + k * 6)
      ctx.strokeStyle = spec.inkLine
      ctx.lineWidth = 1.0
      ctx.stroke()
    }
  }
  ctx.restore()
}

function createCurrencyPlateCanvas(spec) {
  const off = document.createElement('canvas')
  off.width = PLATE_W
  off.height = PLATE_H
  const ctx = off.getContext('2d')
  if (!ctx) return off

  // 1. Dark sculpted vellum paper base gradient (keeps overall canvas deep obsidian)
  const bg = ctx.createLinearGradient(0, 0, PLATE_W, PLATE_H)
  bg.addColorStop(0, spec.paperA)
  bg.addColorStop(0.48, spec.paperB)
  bg.addColorStop(1, spec.paperA)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, PLATE_W, PLATE_H)

  // 2. Dense copperplate guilloché cross-hatch engraving & cellulose texture
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'
  ctx.lineWidth = 0.85
  for (let i = 0; i < 64; i += 1) {
    const y = (i / 64) * PLATE_H
    ctx.beginPath()
    for (let x = 0; x <= PLATE_W; x += 18) {
      const wave = Math.sin(x * 0.018 + i * 0.45) * 9 + Math.cos(x * 0.036 - i * 0.8) * 3.5
      if (x === 0) ctx.moveTo(x, y + wave)
      else ctx.lineTo(x, y + wave)
    }
    ctx.stroke()
  }
  ctx.strokeStyle = spec.inkLine
  ctx.lineWidth = 0.45
  for (let i = 0; i < 38; i += 1) {
    const xBase = (i / 38) * PLATE_W
    ctx.beginPath()
    for (let y = 0; y <= PLATE_H; y += 22) {
      const bend = Math.sin(y * 0.025 + i * 0.6) * 14
      if (y === 0) ctx.moveTo(xBase + bend, y)
      else ctx.lineTo(xBase + bend, y)
    }
    ctx.stroke()
  }

  // 3. Double outer lathe guilloché borders + corner treasury rosettes
  ctx.strokeStyle = spec.foilA + '5a'
  ctx.lineWidth = 1.5
  ctx.strokeRect(18, 18, PLATE_W - 36, PLATE_H - 36)
  ctx.strokeStyle = spec.inkStrong
  ctx.lineWidth = 0.9
  ctx.strokeRect(27, 27, PLATE_W - 54, PLATE_H - 54)

  // Corner guilloché rosette medallions
  drawGuillocheRosette(ctx, 88, 76, 48, 22, 14, 160, spec.inkLine, 0.85)
  drawGuillocheRosette(ctx, PLATE_W - 92, PLATE_H - 82, 54, 24, 16, 180, spec.foilA + '44', 0.95)
  drawGuillocheRosette(ctx, 118, PLATE_H - 72, 40, 18, 12, 140, spec.inkLine, 0.8)

  // Lathe wave ribbon along top & bottom edges
  ctx.strokeStyle = spec.inkLine
  ctx.lineWidth = 0.85
  for (const edgeY of [35, PLATE_H - 35]) {
    ctx.beginPath()
    for (let x = 34; x <= PLATE_W - 34; x += 4) {
      const yy = edgeY + Math.sin(x * 0.14) * 5.2
      if (x === 34) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }

  // 4. Shimmering vertical micro-window security thread
  const threadX = 298
  const tGrad = ctx.createLinearGradient(threadX - 7, 0, threadX + 7, PLATE_H)
  tGrad.addColorStop(0, 'rgba(255,255,255,0.05)')
  tGrad.addColorStop(0.5, spec.threadCol + 'a6')
  tGrad.addColorStop(1, 'rgba(255,255,255,0.05)')
  ctx.fillStyle = tGrad
  for (let seg = 32; seg < PLATE_H - 42; seg += 34) {
    ctx.fillRect(threadX, seg, 7, 21)
  }

  // 5. Central/Right sculpted engraved artwork
  drawEngravedMotif(ctx, spec, 515, 204)

  // 6. Metallic corner & hero numerals + subtle engraved serif typography + serial code
  ctx.fillStyle = spec.foilA
  ctx.font = '600 66px "Playfair Display", Georgia, serif'
  ctx.textBaseline = 'top'
  ctx.fillText(`${spec.symbol}${spec.denom}`, 48, 42)

  ctx.fillStyle = spec.inkStrong
  ctx.font = '600 13px "JetBrains Mono", monospace'
  ctx.fillText(spec.issuer, 52, 122)

  ctx.fillStyle = spec.foilA + 'b8'
  ctx.font = '600 13px "JetBrains Mono", monospace'
  ctx.fillText(`SER ${spec.id.replace('_', '-')}-08492`, 52, PLATE_H - 58)

  // Large bottom-right embossed numeral
  ctx.save()
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = spec.foilA
  ctx.font = '700 84px "Playfair Display", Georgia, serif'
  ctx.fillText(spec.denom, PLATE_W - 44, PLATE_H - 58)
  ctx.fillStyle = spec.inkStrong
  ctx.font = '600 12px "JetBrains Mono", monospace'
  ctx.fillText(spec.title, PLATE_W - 48, PLATE_H - 38)
  ctx.restore()

  // Holographic OVI foil oval badge
  ctx.save()
  const holoGrad = ctx.createLinearGradient(680, 54, 795, 134)
  holoGrad.addColorStop(0, spec.foilA + '55')
  holoGrad.addColorStop(0.5, spec.foilB + '88')
  holoGrad.addColorStop(1, spec.foilA + '33')
  ctx.fillStyle = holoGrad
  ctx.strokeStyle = spec.foilA + 'aa'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.ellipse(738, 92, 48, 28, -0.18, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = '700 18px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${spec.symbol}${spec.denom}`, 738, 92)
  ctx.restore()

  // Soft perimeter vignette baked cleanly into the plate so edges blend organically on black
  const edgeFade = ctx.createRadialGradient(
    PLATE_W * 0.52,
    PLATE_H * 0.5,
    PLATE_H * 0.25,
    PLATE_W * 0.5,
    PLATE_H * 0.5,
    PLATE_W * 0.62,
  )
  edgeFade.addColorStop(0, 'rgba(6, 6, 9, 0)')
  edgeFade.addColorStop(0.74, 'rgba(6, 6, 9, 0.14)')
  edgeFade.addColorStop(1, 'rgba(6, 6, 9, 0.72)')
  ctx.fillStyle = edgeFade
  ctx.fillRect(0, 0, PLATE_W, PLATE_H)

  return off
}

function drawCurvedNotePlate(ctx, plateCanvas, spec, slotState, width, height, nowSec, mouseNorm) {
  const { progress, lane, effectMode, phaseSeed } = slotState
  // Smooth fade envelope in and out (peaks gently, never pops abruptly)
  const fadeIn = Math.min(1, progress / 0.22)
  const fadeOut = Math.min(1, (1 - progress) / 0.24)
  const alpha = Math.pow(Math.max(0, Math.min(fadeIn, fadeOut)), 1.35)
  if (alpha <= 0.008) return

  // Flanking & depth-layered anchor coordinates so centered auth card stays focal & readable
  let anchorX
  let anchorY
  let baseScale
  let rotAngle
  let driftX
  let driftY
  let waveAmp = 9
  let peakAlpha

  if (lane === 0) {
    // Left flank undulating mid-scale sweep
    anchorX = width * 0.19
    anchorY = height * 0.44
    baseScale = Math.min(0.68, width / 1650)
    rotAngle = -0.22 + (progress - 0.5) * 0.16
    driftX = (progress - 0.5) * 90
    driftY = Math.sin(progress * Math.PI * 1.4 + phaseSeed) * 44
    peakAlpha = 0.54
  } else if (lane === 1) {
    // Right cinematic macro close-up glide (inspired by reference macro banknote video)
    anchorX = width * 0.82
    anchorY = height * 0.62
    baseScale = effectMode === 'macroCorner' ? Math.min(0.96, width / 1180) : Math.min(0.74, width / 1500)
    rotAngle = 0.18 - (progress - 0.5) * 0.14
    driftX = -(progress - 0.5) * 110
    driftY = -Math.cos(progress * Math.PI + phaseSeed) * 38
    waveAmp = 12
    peakAlpha = 0.64
  } else if (lane === 2) {
    // Upper-right / top receding horizon plane
    anchorX = width * 0.72
    anchorY = height * 0.22
    baseScale = Math.min(0.54, width / 2050)
    rotAngle = -0.10 + (progress - 0.5) * 0.12
    driftX = (progress - 0.5) * 140
    driftY = Math.sin(progress * Math.PI * 2 + phaseSeed) * 22
    waveAmp = 7
    peakAlpha = 0.42
  } else {
    // Lower-left emerging diagonal foil sweep
    anchorX = width * 0.24
    anchorY = height * 0.79
    baseScale = Math.min(0.64, width / 1720)
    rotAngle = 0.12 + (progress - 0.5) * 0.10
    driftX = (progress - 0.5) * 120
    driftY = -(progress - 0.5) * 62
    waveAmp = 10
    peakAlpha = 0.50
  }

  // Subtle interactive parallax tilt from cursor position
  const px = anchorX + driftX + mouseNorm.x * (lane === 1 ? -28 : -16)
  const py = anchorY + driftY + mouseNorm.y * -16

  const drawW = PLATE_W * baseScale
  const drawH = PLATE_H * baseScale
  const slices = 56

  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(rotAngle + mouseNorm.x * 0.035)
  ctx.globalAlpha = alpha * peakAlpha

  // Smooth multi-strip 3D paper-flex wave without per-slice seam shadows
  const srcSliceW = PLATE_W / slices
  const dstSliceW = drawW / slices
  for (let s = 0; s < slices; s += 1) {
    const u = s / slices
    const phase = u * Math.PI * 1.9 - nowSec * 1.35 + phaseSeed
    const offsetY = Math.sin(phase) * waveAmp
    const skewScale = 1 + Math.cos(u * Math.PI * 1.7 + nowSec * 0.9) * 0.032
    const sx = s * srcSliceW
    const dx = -drawW * 0.5 + s * dstSliceW
    const dy = -drawH * 0.5 + offsetY
    ctx.drawImage(
      plateCanvas,
      sx,
      0,
      srcSliceW + 1.2,
      PLATE_H,
      dx,
      dy,
      dstSliceW + 1.2,
      drawH * skewScale,
    )
    // Subtle studio crest highlight / fold shadow aligned with wave slope
    const slope = Math.cos(phase)
    if (slope > 0.15) {
      ctx.fillStyle = `rgba(255, 248, 230, ${(slope - 0.15) * 0.075})`
      ctx.fillRect(dx, dy, dstSliceW + 0.6, drawH * skewScale)
    }
  }

  // Real-time sweeping cinematic spotlight & iridescent security glint across the note
  ctx.globalCompositeOperation = 'screen'
  const sweepPos = ((progress * 1.65 + mouseNorm.x * 0.18) % 1.4) - 0.2
  const sweepX = (sweepPos - 0.5) * drawW * 1.3
  const sheen = ctx.createLinearGradient(sweepX - 150, -drawH * 0.6, sweepX + 150, drawH * 0.6)
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)')
  sheen.addColorStop(0.45, spec.foilA + '26')
  sheen.addColorStop(0.5, 'rgba(255, 250, 236, 0.26)')
  sheen.addColorStop(0.55, spec.foilB + '26')
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = sheen
  ctx.fillRect(-drawW * 0.5, -drawH * 0.56, drawW, drawH * 1.12)

  ctx.restore()
}

export default function AuthCurrencyBackdrop() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return undefined

    // Pre-generate high-detail procedural engraved currency plate textures once
    const plates = CURRENCY_SPECS.map(spec => ({
      spec,
      canvas: createCurrencyPlateCanvas(spec),
    }))

    // Atmospheric ambient gold/platinum dust motes keeping matte-black depth alive
    const motes = Array.from({ length: 85 }, (_, i) => ({
      x: ((i * 137.5) % 100) / 100,
      y: ((i * 73.1 + 19) % 100) / 100,
      r: 0.7 + (i % 4) * 0.42,
      vx: ((i % 7) - 3) * 0.004,
      vy: -0.008 - (i % 5) * 0.003,
      gold: i % 3 === 0,
      phase: i * 0.9,
    }))

    // 4 staggered lanes so 3-4 DIFFERENT currency effects are always dynamically visible,
    // then hand off smoothly to other currency notes & camera effects
    const slots = [
      { lane: 0, currencyIdx: 0, effectIdx: 1, progress: 0.18, duration: 8.6, phaseSeed: 0.4 }, // INR 500
      { lane: 1, currencyIdx: 2, effectIdx: 0, progress: 0.46, duration: 9.4, phaseSeed: 1.7 }, // USD 100 macro
      { lane: 2, currencyIdx: 3, effectIdx: 2, progress: 0.72, duration: 10.2, phaseSeed: 2.9 }, // EUR 500
      { lane: 3, currencyIdx: 1, effectIdx: 3, progress: 0.88, duration: 8.9, phaseSeed: 4.1 }, // INR 2000
    ]
    let nextCurrencyCursor = 4

    const pickNextCurrency = activeSlots => {
      const used = new Set(activeSlots.map(s => s.currencyIdx))
      for (let attempt = 0; attempt < plates.length; attempt += 1) {
        const candidate = (nextCurrencyCursor + attempt) % plates.length
        if (!used.has(candidate)) {
          nextCurrencyCursor = (candidate + 1) % plates.length
          return candidate
        }
      }
      const fallback = nextCurrencyCursor % plates.length
      nextCurrencyCursor = (fallback + 1) % plates.length
      return fallback
    }

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    let mouseTarget = { x: 0, y: 0 }
    let mouseSmooth = { x: 0, y: 0 }
    const onPointerMove = e => {
      mouseTarget = {
        x: (e.clientX / Math.max(1, width)) * 2 - 1,
        y: (e.clientY / Math.max(1, height)) * 2 - 1,
      }
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches
    const onMotion = () => {
      reduced = motionQuery.matches
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    motionQuery.addEventListener('change', onMotion)

    let raf = 0
    let prevTime = performance.now()
    let simTime = 0

    const renderFrame = now => {
      const dt = reduced ? 0 : Math.min(0.05, Math.max(0, (now - prevTime) / 1000))
      prevTime = now
      simTime += dt

      mouseSmooth.x += (mouseTarget.x - mouseSmooth.x) * 0.06
      mouseSmooth.y += (mouseTarget.y - mouseSmooth.y) * 0.06

      // Strict pure matte black base (#060609)
      ctx.fillStyle = '#060609'
      ctx.fillRect(0, 0, width, height)

      // Subtle dark obsidian radial atmospheric glow behind the scene
      const amb = ctx.createRadialGradient(
        width * (0.5 + mouseSmooth.x * 0.06),
        height * (0.48 + mouseSmooth.y * 0.05),
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.68,
      )
      amb.addColorStop(0, 'rgba(226, 185, 108, 0.055)')
      amb.addColorStop(0.45, 'rgba(18, 22, 32, 0.24)')
      amb.addColorStop(1, 'rgba(6, 6, 9, 0.96)')
      ctx.fillStyle = amb
      ctx.fillRect(0, 0, width, height)

      // Ambient drifting financial gold/silver micro particles
      for (const m of motes) {
        if (!reduced) {
          m.x = (m.x + m.vx * dt + 1) % 1
          m.y = (m.y + m.vy * dt + 1) % 1
        }
        const tw = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(simTime * 1.4 + m.phase))
        ctx.fillStyle = m.gold ? `rgba(228, 190, 115, ${tw})` : `rgba(220, 226, 238, ${tw * 0.72})`
        ctx.beginPath()
        ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Advance & draw 3-4 dynamic animated currency note slots simultaneously
      for (const slot of slots) {
        if (!reduced) {
          slot.progress += dt / slot.duration
          if (slot.progress >= 1) {
            slot.progress -= 1
            slot.currencyIdx = pickNextCurrency(slots)
            slot.effectIdx = (slot.effectIdx + 1) % EFFECT_MODES.length
            slot.phaseSeed = (slot.phaseSeed + 1.37) % (Math.PI * 2)
          }
        }
        const entry = plates[slot.currencyIdx]
        drawCurvedNotePlate(
          ctx,
          entry.canvas,
          entry.spec,
          {
            progress: slot.progress,
            lane: slot.lane,
            effectMode: EFFECT_MODES[slot.effectIdx],
            phaseSeed: slot.phaseSeed,
          },
          width,
          height,
          simTime,
          mouseSmooth,
        )
      }

      // Soft edge & center vignette so the pure black background frames the Sign In card cleanly
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.2,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72,
      )
      vig.addColorStop(0, 'rgba(6, 6, 9, 0.24)')
      vig.addColorStop(0.6, 'rgba(6, 6, 9, 0.08)')
      vig.addColorStop(1, 'rgba(6, 6, 9, 0.78)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, width, height)

      if (!reduced) {
        raf = requestAnimationFrame(renderFrame)
      }
    }

    raf = requestAnimationFrame(renderFrame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      motionQuery.removeEventListener('change', onMotion)
    }
  }, [])

  return <canvas ref={canvasRef} className="auth-currency-field" aria-hidden="true" />
}

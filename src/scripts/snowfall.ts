type Flake = {
  x: number
  y: number
  radius: number
  speed: number
  drift: number
  phase: number
  opacity: number
}

const canvas = document.querySelector<HTMLCanvasElement>('[data-snowfall]')
const toggle = document.querySelector<HTMLButtonElement>('[data-snow-toggle]')
const context = canvas?.getContext('2d')
const navCanvas = document.querySelector<HTMLCanvasElement>('[data-resort-nav-snow]')
const navContext = navCanvas?.getContext('2d')

if (canvas && toggle && context) {
  const root = document.documentElement
  const flakeSettings = {
    // 雪花半徑 = 最小值 + 0 到變動值的亂數；單位 px。
    minRadiusPx: 0.8,
    radiusRangePx: 2.3,
    // 下落速度 = 最小值 + 0 到變動值的亂數；單位 px/秒。
    minFallSpeedPxPerSec: 55,
    fallSpeedRangePxPerSec: 77,
    // 左右漂移速度；負值往左，正值往右，單位 px/秒。
    minDriftPxPerSec: -15,
    driftRangePxPerSec: 22,
    // 額外左右擺動：振幅越大越明顯，時間尺度越大越慢。
    swayPxPerSec: 30,
    swayTimeScaleMs: 900,
    // 雪花透明度 = 最小值 + 0 到變動值的亂數；總和勿超過 1。
    minOpacity: 0.38,
    opacityRange: 0.58,
    // 雪花顏色，格式為 RGB 三個數值。
    colorRgb: '231, 246, 255',
    // 新雪花從畫面上方多少 px 處開始落下。
    spawnOffsetPx: 8,
  }
  const densitySettings = {
    // 初始數量 = min(上限, round(畫面寬度 / 寬度除數) + 基數)；除數越小越密。
    initialMax: 132,
    initialWidthDivisorPx: 12,
    initialBase: 20,
    // 每秒補充數量 = min(上限, 基數 + 畫面寬度 / 寬度除數)。
    spawnMaxPerSec: 16,
    spawnBasePerSec: 6,
    spawnWidthDivisorPx: 110,
    // 畫面上同時存在的雪花數量上限；同樣是寬度除數越小越密。
    concurrentMax: 130,
    concurrentWidthDivisorPx: 10,
    concurrentBase: 28,
  }
  const pileSettings = {
    // 每個積雪欄位的寬度；越小，積雪輪廓越細緻。
    columnWidthPx: 5,
    // 單片雪落地增加的高度 = 基數 + 該雪花半徑，單位 px。
    depositBasePx: 1.3,
    // 相鄰欄位允許的最大高度差；越小，雪堆越平緩，單位 px。
    maxSlopePxPerColumn: 2,
    // 每影格整理積雪的次數；越多越快消除陡坡，但運算量也越高。
    settlingPasses: 3,
    // 積雪表面平滑範圍，越大越圓潤；同時用於雪花落地位置，單位 px。
    smoothingRadiusPx: 30,
    // 從落點往左右擴散的比例，依序為中心到外側各欄位。
    spreadWeights:  [0.68, 0.64, 0.55, 0.45, 0.35, 0.27, 0.2, 0.13],
    // 積雪頂部與底部顏色。
    topColor: 'rgba(230, 246, 253, 0.88)',
    bottomColor: 'rgba(169, 210, 230, 0.68)',
  }
  const renderSettings = {
    // 畫布像素密度上限；越高越清晰，但繪製成本也越高。
    maxPixelRatio: 2,
    // 最短影格間隔 32ms 約為每秒 30 張；延遲過久時最多補算 64ms。
    frameIntervalMs: 32,
    maxElapsedMs: 64,
  }
  const resetSettings = {
    // 動畫累計運行多久後開始重置，單位 ms；1 分鐘 = 60_000。
    activeTimeMs: 1200_000,
    // 積雪淡出後清空的時間，單位 ms。
    fadeDurationMs: 300,
    // 積雪高度達畫面高度的比例或像素上限時重置，取兩者較小值。
    heightRatio: 0.55,
    heightCapPx: 1000,
  }
  let savedPreference: string | null = null
  try {
    savedPreference = localStorage.getItem('jp-ski-snow-enabled')
  } catch {
    // Keep the switch usable when storage is unavailable.
  }
  let enabled = savedPreference !== 'false'
  let width = 0
  let height = 0
  let pile: number[] = []
  let surface: number[] = []
  let flakes: Flake[] = []
  let peak = 0
  let activeMs = 0
  let resetStarted = 0
  let spawnBudget = 0
  let lastFrame = 0
  let frameId = 0

  const makeFlake = (initial = false): Flake => ({
    x: Math.random() * width,
    y: initial ? Math.random() * height : -flakeSettings.spawnOffsetPx,
    radius: flakeSettings.minRadiusPx + Math.random() * flakeSettings.radiusRangePx,
    speed: flakeSettings.minFallSpeedPxPerSec + Math.random() * flakeSettings.fallSpeedRangePxPerSec,
    drift: flakeSettings.minDriftPxPerSec + Math.random() * flakeSettings.driftRangePxPerSec,
    phase: Math.random() * Math.PI * 2,
    opacity: flakeSettings.minOpacity + Math.random() * flakeSettings.opacityRange,
  })

  const resizeScene = () => {
    width = Math.max(window.innerWidth, 1)
    height = Math.max(window.innerHeight, 1)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, renderSettings.maxPixelRatio)
    canvas.width = Math.round(width * pixelRatio)
    canvas.height = Math.round(height * pixelRatio)
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    pile = Array(Math.ceil(width / pileSettings.columnWidthPx) + 1).fill(0)
    surface = pile.slice()
    const initialCount = Math.min(
      densitySettings.initialMax,
      Math.round(width / densitySettings.initialWidthDivisorPx) + densitySettings.initialBase,
    )
    flakes = Array.from({ length: initialCount }, () => makeFlake(true))
    peak = 0
    activeMs = 0
    resetStarted = 0
    spawnBudget = 0
    lastFrame = 0
  }

  const deposit = (flake: Flake) => {
    const column = Math.min(pile.length - 1, Math.max(0, Math.floor(flake.x / pileSettings.columnWidthPx)))
    const amount = pileSettings.depositBasePx + flake.radius
    const spreadRadius = pileSettings.spreadWeights.length - 1
    for (let offset = -spreadRadius; offset <= spreadRadius; offset += 1) {
      const index = column + offset
      if (index < 0 || index >= pile.length) continue
      const distance = Math.abs(offset)
      pile[index] += amount * pileSettings.spreadWeights[distance]
    }
  }

  const settlePile = () => {
    const maxSlope = Math.max(0, pileSettings.maxSlopePxPerColumn)
    for (let pass = 0; pass < pileSettings.settlingPasses; pass += 1) {
      let moved = false
      for (let step = 0; step < pile.length - 1; step += 1) {
        const index = pass % 2 === 0 ? step : pile.length - 2 - step
        const difference = pile[index] - pile[index + 1]
        if (Math.abs(difference) <= maxSlope) continue
        const transfer = (Math.abs(difference) - maxSlope) / 2
        const direction = Math.sign(difference)
        pile[index] -= direction * transfer
        pile[index + 1] += direction * transfer
        moved = true
      }
      if (!moved) break
    }
    peak = 0
    for (const columnHeight of pile) peak = Math.max(peak, columnHeight)
  }

  const smoothPile = () => {
    const radius = Math.max(1, Math.round(pileSettings.smoothingRadiusPx / pileSettings.columnWidthPx))
    surface = pile.map((_, column) => {
      let total = 0
      let totalWeight = 0
      for (let offset = -radius; offset <= radius; offset += 1) {
        const neighbor = Math.min(pile.length - 1, Math.max(0, column + offset))
        const weight = radius + 1 - Math.abs(offset)
        total += pile[neighbor] * weight
        totalWeight += weight
      }
      return total / totalWeight
    })
  }

  const drawPile = (opacity: number) => {
    if (peak < 1 || opacity <= 0) return
    context.save()
    context.globalAlpha = opacity
    const fill = context.createLinearGradient(0, height - peak, 0, height)
    fill.addColorStop(0, pileSettings.topColor)
    fill.addColorStop(1, pileSettings.bottomColor)
    context.fillStyle = fill
    context.beginPath()
    context.moveTo(0, height)
    context.lineTo(0, height - surface[0])
    let previousX = 0
    let previousY = height - surface[0]
    for (let index = 1; index < surface.length; index += 1) {
      const x = Math.min(width, index * pileSettings.columnWidthPx)
      const y = height - surface[index]
      context.quadraticCurveTo(
        previousX, previousY,
        (previousX + x) / 2, (previousY + y) / 2,
      )
      previousX = x
      previousY = y
    }
    context.quadraticCurveTo(previousX, previousY, width, previousY)
    context.lineTo(width, height)
    context.closePath()
    context.fill()
    context.restore()
  }

  const drawNavFlakes = () => {
    if (!navCanvas || !navContext) return
    const bounds = navCanvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height || bounds.bottom <= 0 || bounds.top >= height) return

    const scaleX = canvas.width / width
    const scaleY = canvas.height / height
    const targetWidth = Math.round(bounds.width * scaleX)
    const targetHeight = Math.round(bounds.height * scaleY)
    if (navCanvas.width !== targetWidth) navCanvas.width = targetWidth
    if (navCanvas.height !== targetHeight) navCanvas.height = targetHeight

    navContext.clearRect(0, 0, targetWidth, targetHeight)
    navContext.drawImage(canvas, -bounds.left * scaleX, -bounds.top * scaleY)
  }

  const draw = (now: number) => {
    context.clearRect(0, 0, width, height)
    flakes.forEach((flake) => {
      context.beginPath()
      context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
      context.fillStyle = `rgba(${flakeSettings.colorRgb}, ${flake.opacity})`
      context.fill()
    })
    // Copy only the falling flakes. The pile stays on the background canvas.
    drawNavFlakes()
    const pileOpacity = resetStarted
      ? 1 - Math.min((now - resetStarted) / resetSettings.fadeDurationMs, 1)
      : 1
    drawPile(pileOpacity)
  }

  const tick = (now: number) => {
    frameId = window.requestAnimationFrame(tick)
    if (lastFrame && now - lastFrame < renderSettings.frameIntervalMs) return
    const elapsed = lastFrame
      ? Math.min(now - lastFrame, renderSettings.maxElapsedMs)
      : renderSettings.frameIntervalMs
    lastFrame = now
    const seconds = elapsed / 1000
    activeMs += elapsed

    if (resetStarted && now - resetStarted >= resetSettings.fadeDurationMs) {
      pile.fill(0)
      surface.fill(0)
      peak = 0
      activeMs = 0
      resetStarted = 0
    }

    const spawnRate = Math.min(
      densitySettings.spawnMaxPerSec,
      densitySettings.spawnBasePerSec + width / densitySettings.spawnWidthDivisorPx,
    )
    spawnBudget += seconds * spawnRate
    const maxFlakes = Math.min(
      densitySettings.concurrentMax,
      Math.round(width / densitySettings.concurrentWidthDivisorPx) + densitySettings.concurrentBase,
    )
    while (spawnBudget >= 1) {
      if (flakes.length < maxFlakes) flakes.push(makeFlake())
      spawnBudget -= 1
    }

    for (let index = flakes.length - 1; index >= 0; index -= 1) {
      const flake = flakes[index]
      flake.x += (
        flake.drift + Math.sin(now / flakeSettings.swayTimeScaleMs + flake.phase) * flakeSettings.swayPxPerSec
      ) * seconds
      flake.y += flake.speed * seconds
      if (flake.x < 0) flake.x += width
      if (flake.x >= width) flake.x -= width

      const column = Math.min(pile.length - 1, Math.floor(flake.x / pileSettings.columnWidthPx))
      if (flake.y < height - surface[column] - flake.radius) continue
      if (!resetStarted) deposit(flake)
      flakes[index] = flakes[flakes.length - 1]
      flakes.pop()
    }

    if (!resetStarted) {
      settlePile()
      smoothPile()
    }

    const maxPileHeight = Math.min(height * resetSettings.heightRatio, resetSettings.heightCapPx)
    if (!resetStarted && (activeMs >= resetSettings.activeTimeMs || peak >= maxPileHeight)) {
      resetStarted = now
    }
    draw(now)
  }

  const stop = () => {
    if (frameId) window.cancelAnimationFrame(frameId)
    frameId = 0
    context.clearRect(0, 0, width, height)
    if (navCanvas && navContext) navContext.clearRect(0, 0, navCanvas.width, navCanvas.height)
  }

  const sync = () => {
    root.dataset.snow = enabled ? 'on' : 'off'
    toggle.setAttribute('aria-pressed', String(enabled))
    const actionLabel = enabled ? '關閉降雪效果' : '開啟降雪效果'
    toggle.setAttribute('aria-label', actionLabel)
    toggle.title = actionLabel

    const shouldRun = enabled && root.dataset.theme === 'blue-night' && !document.hidden
    if (shouldRun && !frameId) {
      resizeScene()
      frameId = window.requestAnimationFrame(tick)
    } else if (!shouldRun && frameId) {
      stop()
    }
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled
    savedPreference = String(enabled)
    try {
      localStorage.setItem('jp-ski-snow-enabled', savedPreference)
    } catch {
      // The current page can still be switched when storage is unavailable.
    }
    sync()
  })

  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('resize', () => {
    if (frameId) resizeScene()
  })
  sync()
}

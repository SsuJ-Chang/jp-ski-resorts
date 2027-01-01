import { getJapanSnowDepthDate, getSnowDepthDisplay, type SnowDepthSeries } from '../utils/resortDetail'

let previousDate: string | undefined

export function refreshSnowDepths() {
  const eligibleDate = getJapanSnowDepthDate()
  if (previousDate === eligibleDate) return
  previousDate = eligibleDate

  for (const element of document.querySelectorAll<HTMLElement>('[data-snow-depth-series]')) {
    const series = JSON.parse(element.dataset.snowDepthSeries!) as SnowDepthSeries
    const display = getSnowDepthDisplay(series, eligibleDate)
    element.dataset.snowDepthValue = display.value
    const value = element.querySelector<HTMLElement>('[data-snow-depth-number]')
    if (value) value.textContent = display.value
    element.title = display.title
    const accessible = element.querySelector<HTMLElement>('[data-snow-depth-accessible]')
    if (accessible) accessible.textContent = `積雪量 ${display.value} 公分`
  }
  window.dispatchEvent(new Event('snow-depth:change'))
}

refreshSnowDepths()
window.addEventListener('pageshow', refreshSnowDepths)
document.addEventListener('visibilitychange', refreshSnowDepths)
window.setInterval(refreshSnowDepths, 60_000)

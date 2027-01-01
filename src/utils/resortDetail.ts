export type WeatherIconKey =
  | 'snow-heavy'
  | 'snow-rain'
  | 'snow-cloud'
  | 'sun-snow'
  | 'snow'
  | 'sun-cloud'
  | 'cloud-sun'
  | 'cloud'
  | 'sun'
  | 'rain'
  | 'fallback'

const EMPTY_SNOW_DEPTH_VALUES = new Set([
  '-',
  'N/A',
  'n/a',
  '未提供',
  '待補',
  '待確認',
  'to be filled',
])

export const getSnowDepthCentimeters = (value?: string): string | undefined =>
  value?.trim().match(/^(\d+(?:\.\d+)?)\s*(?:cm|公分)?$/i)?.[1]

export const isDisplayableSnowDepth = (value?: string): boolean => {
  const normalizedValue = value?.trim()
  if (!normalizedValue) return false

  return (
    !EMPTY_SNOW_DEPTH_VALUES.has(normalizedValue) &&
    !/^0(?:\.0+)?\s*(cm|公分)?$/i.test(normalizedValue)
  )
}

export const getForecastCalendarDate = (date: string, updatedAt?: string): string | undefined => {
  const fullDate = date.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/)
  const shortDate = date.match(/^(\d{1,2})\/(\d{1,2})(?!\d)/)
  const updatedDate = updatedAt?.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/)
  const formatDate = (year: number, month: number, day: number): string | undefined => {
    const value = new Date(Date.UTC(year, month - 1, day))
    if (value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day) return undefined
    return value.toISOString().slice(0, 10)
  }

  if (fullDate) return formatDate(Number(fullDate[1]), Number(fullDate[2]), Number(fullDate[3]))
  if (!shortDate || !updatedDate) return undefined

  const [, year, month, day] = updatedDate.map(Number)
  const updatedDay = Date.UTC(year, month - 1, day)
  const forecastMonth = Number(shortDate[1])
  const forecastDay = Number(shortDate[2])

  // Existing forecasts omit the year, so resolve December/January using the snapshot date.
  const forecastYear = [year, year - 1, year + 1].reduce((nearest, candidate) => {
    const distance = (value: number) => Math.abs(Date.UTC(value, forecastMonth - 1, forecastDay) - updatedDay)
    return distance(candidate) < distance(nearest) ? candidate : nearest
  })
  return formatDate(forecastYear, forecastMonth, forecastDay)
}

// Keep the source observation intact. Only derive an estimated display value.
export type SnowDepthWeather = {
  snowDepth?: string
  updatedAt?: string
  forecast?: ReadonlyArray<{ date: string; snowfallCm?: number }>
}

export type SnowDepthSeries = {
  measured: string
  measuredDate?: string
  estimates: Record<string, number>
}

export const getJapanDate = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)

// Before 18:00 JST, the latest eligible forecast day is yesterday.
// Japan has no daylight saving time, so shifting by 18 hours also handles year rollover.
export const getJapanSnowDepthDate = (now = new Date()) =>
  getJapanDate(new Date(now.getTime() - 18 * 60 * 60 * 1000))

export const getSnowDepthSeries = (weather?: SnowDepthWeather): SnowDepthSeries | undefined => {
  const measured = getSnowDepthCentimeters(weather?.snowDepth)
  if (measured === undefined) return undefined
  const measuredDate = weather?.updatedAt
    ? getForecastCalendarDate(weather.updatedAt)
    : undefined
  const estimates: Record<string, number> = {}
  if (!measuredDate) return { measured, estimates }

  const forecasts = new Map<string, number | undefined>()
  for (const day of weather?.forecast ?? []) {
    const date = getForecastCalendarDate(day.date, weather?.updatedAt)
    if (date) forecasts.set(date, day.snowfallCm)
  }
  // Include the snapshot day's forecast when available, starting at 18:00 JST.
  // Before that cutoff, the display falls back to the original reported depth.
  const firstDaySnowfall = forecasts.get(measuredDate)
  let total = Number(measured)
  if (firstDaySnowfall !== undefined && Number.isFinite(firstDaySnowfall) && firstDaySnowfall >= 0) {
    total += firstDaySnowfall
    estimates[measuredDate] = Math.floor(total / 5) * 5
  }
  const cursor = new Date(measuredDate + 'T00:00:00Z')
  // Later missing forecast amounts stop the projection; do not treat them as zero.
  for (let offset = 1; offset <= 6; offset++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    const date = cursor.toISOString().slice(0, 10)
    const snowfall = forecasts.get(date)
    if (snowfall === undefined || !Number.isFinite(snowfall) || snowfall < 0) break
    total += snowfall
    estimates[date] = Math.floor(total / 5) * 5
  }
  return { measured, measuredDate, estimates }
}

export const getSnowDepthDisplay = (series: SnowDepthSeries, eligibleDate = getJapanSnowDepthDate()) => {
  const estimate = series.estimates[eligibleDate]
  const estimated = estimate !== undefined
  const reportedDate = series.measuredDate ? `（${series.measuredDate}）` : ''
  return {
    value: estimated ? String(estimate) : series.measured,
    estimated,
    // Keep provenance available on hover without an extra visible caption.
    title: `公告積雪 ${series.measured} cm${reportedDate}${estimated ? '＋每日降雪預報' : ''}`,
  }
}

export const getAccessTimeLabel = (estimatedTime?: string): string =>
  estimatedTime?.split(/[，,、；;]/)[0]?.trim() ?? ''

export const getMaxSlopeLabel = (
  details?: ReadonlyArray<{ maxSlope?: string }>,
): { value: string; unit: string; suffix?: string } | undefined => {
  if (!details || details.length === 0) return undefined

  let bestValue: number | undefined
  let bestHasPlus = false

  for (const course of details) {
    const raw = course.maxSlope?.trim()
    if (!raw) continue

    const match = raw.match(/(\d+(?:\.\d+)?)/)
    if (!match) continue

    const parsed = Number.parseFloat(match[1])
    if (!Number.isFinite(parsed)) continue

    const hasPlus = /以上|\+/.test(raw)
    if (
      bestValue === undefined ||
      parsed > bestValue ||
      (parsed === bestValue && hasPlus && !bestHasPlus)
    ) {
      bestValue = parsed
      bestHasPlus = hasPlus
    }
  }

  if (bestValue === undefined) return undefined

  const formatted = Number.isInteger(bestValue)
    ? String(bestValue)
    : String(Number(bestValue.toFixed(1)))

  return {
    value: formatted,
    unit: '°',
    suffix: bestHasPlus ? '以上' : undefined,
  }
}

export const getWeatherIconKey = (weatherText?: string): WeatherIconKey => {
  const text = weatherText?.trim() ?? ''
  if (!text) return 'fallback'

  const hasSnow = /雪/.test(text)
  const hasHeavySnow = /大雪|暴雪/.test(text)
  const hasRain = /雨/.test(text)
  const hasSun = /晴/.test(text)
  const hasCloud = /陰|多雲/.test(text)

  if (hasSnow && hasRain) return 'snow-rain'
  if (hasHeavySnow) return 'snow-heavy'
  if (hasSun && hasSnow) return 'sun-snow'
  if (hasSnow && hasCloud) return 'snow-cloud'
  if (hasSnow) return 'snow'
  if (hasSun && hasCloud) {
    return text.indexOf('晴') <= text.search(/陰|多雲/) ? 'sun-cloud' : 'cloud-sun'
  }
  if (hasRain) return 'rain'
  if (hasSun) return 'sun'
  if (hasCloud) return 'cloud'

  return 'fallback'
}

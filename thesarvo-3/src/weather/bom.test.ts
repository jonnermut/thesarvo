import { afterEach, expect, it, vi } from 'vitest'
import { deltaT, fetchWeather, parseDays, parseHourly, parseObservation, parseSwell, parseTexts, parseYesterdayRain } from './bom'
import { iconKind } from './icons'
import { PLACES } from './places'

const now = new Date('2026-10-29T03:00:00Z')
const day = (date: string, air: object) => ({ date_utc: date, atm: { surf_air: air } })

it('reads the daily forecast from today on and ignores what is missing', () => {
  const days = parseDays({ fcst: { daily: [
    day('2026-10-27T13:00:00Z', { temp_max_cel: 1 }),
    day('2026-10-28T13:00:00Z', { temp_max_cel: 20, temp_min_cel: 10, precip: { any_probability_percent: 20, exceeding_25percentchance_total_mm: 0 }, weather: { icon_code: 3 } }),
    day('2026-10-29T13:00:00Z', {}),
    { atm: {} },
  ] } }, now)
  expect(days).toHaveLength(2)
  expect(days[0]).toEqual({ date: '2026-10-28T13:00:00Z', icon: 'partly_cloudy', min: 10, max: 20, short: '', text: '', rainChance: 20, rainMax: 0, fire: '', humMin: null, humMax: null, deltaMax: null })
  expect(days[1]).toMatchObject({ icon: '', max: null, min: null, rainChance: null })
  expect(parseDays('nonsense')).toEqual([])
})

it('draws every one of the Bureau\'s numbered pictures, and a day without one from its rain chance', () => {
  const icon = (code: number | null, chance: number | null) => parseDays({ fcst: { daily: [day('2026-10-29T13:00:00Z', { weather: { icon_code: code }, precip: { any_probability_percent: chance } })] } }, now)[0].icon
  for (const code of [1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]) expect(iconKind(icon(code, null)), `${code}`).toBeDefined()
  expect([icon(null, 60), icon(null, 30), icon(null, 10), icon(null, null)]).toEqual(['shower', 'partly_cloudy', 'mostly_sunny', ''])
})

it('reads the written forecast for a town and for a district', () => {
  const texts = parseTexts({ fcst: { daily: [
    { date_utc: '2026-10-28T13:00:00Z', atm: { surf_air: { weather: { precis_text: 'Cloudy.', locality_text: 'Winds westerly.' } } }, terr: { surf_land: { fire_danger: { locality_text: 'High' } } } },
    { date_utc: '2026-10-29T13:00:00Z', atm: { surf_air: { weather: { public_district_text: 'Showers inland.' } } }, terr: { surf_land: { fire_danger: { rating: { public_district_code: 'Moderate' } } } } },
  ] } })
  expect(texts.get('2026-10-29')).toEqual({ short: 'Cloudy.', text: 'Winds westerly.', fire: 'High' })
  expect(texts.get('2026-10-30')).toEqual({ short: '', text: 'Showers inland.', fire: 'Moderate' })
  expect(parseTexts(null).size).toBe(0)
})

it('reads an observation in km/h, and nothing from an error', () => {
  const read = parseObservation({ stn: { identity: { bom_stn_num: 94029, bom_stn_name: 'Hobart' } }, obs: { datetime_utc: '2026-10-29T02:30:00Z', temp: { dry_bulb_1min_cel: 19.4, apparent_1min_cel: 15, rel_hum_percent: 50 }, wind: { speed_10m_mps: 10, dirn_10m_ord: 'NW', gust_speed_10m_mps: 15 }, precip: { since_0900lct_total_mm: 0 } } })
  expect(read).toEqual({ temp: 19.4, feels: 15, wind: 36, windDir: 'NW', gust: 54, rain: 0, humidity: 50, deltaT: deltaT(19.4, 50), station: 'Hobart', stationId: '094029', at: '2026-10-29T02:30:00Z' })
  expect(parseObservation({ errors: [{ code: 'WEATHER-400' }] })).toBeNull()
})

it('works out delta-T from temperature and humidity', () => {
  expect(deltaT(20, 50)).toBeCloseTo(6.3, 0)
  expect(deltaT(30, 20)).toBeCloseTo(14.1, 0)
  expect(deltaT(10, 100)).toBeLessThan(0.5)
  expect(deltaT(null, 50)).toBeNull()
  expect(deltaT(20, null)).toBeNull()
  expect(deltaT(20, 0)).toBeNull()
})

it('folds the hourly forecast into a humidity range and the highest delta-T for each Tasmanian day', () => {
  const hour = (time: string, temp: number, hum?: number) => ({ time_utc: time, atm: { surf_air: { temp_cel: temp, hum_relative_percent: hum } } })
  const days = parseHourly({ fcst: [{ '1hourly': [hour('2026-10-29T14:00:00Z', 12, 80), hour('2026-10-30T01:00:00Z', 22, 35)] }, { '1hourly': [hour('2026-10-30T04:00:00Z', 18, 60), hour('2026-10-30T05:00:00Z', 18)] }] })
  expect([...days.keys()]).toEqual(['2026-10-30'])
  expect(days.get('2026-10-30')).toMatchObject({ humMin: 35, humMax: 80, deltaMax: deltaT(22, 35) })
  expect(parseHourly(null).size).toBe(0)
})

it('reads yesterday\'s rain, the first day of the Open-Meteo series, and nothing from rubbish', () => {
  expect(parseYesterdayRain({ daily: { time: ['2026-11-03', '2026-11-04'], precipitation_sum: [0.1, 6.2] } })).toBe(0.1)
  expect(parseYesterdayRain({ daily: { precipitation_sum: [null] } })).toBeNull()
  expect(parseYesterdayRain('nonsense')).toBeNull()
})

it('reads the current swell: height, period and the compass point it comes from', () => {
  expect(parseSwell({ current: { swell_wave_height: 0.82, swell_wave_period: 7.95, swell_wave_direction: 219, wave_height: 1.1 } })).toEqual({ height: 0.82, period: 7.95, dir: 'SW' })
  expect(parseSwell({ current: { wave_height: 1.1, wave_direction: 355 } })).toEqual({ height: 1.1, period: null, dir: 'N' })
  expect(parseSwell({})).toBeNull()
})

afterEach(() => vi.unstubAllGlobals())

it('asks for a place through our own site, keeps the forecast when the extras fail, and asks only once', async () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
  const asked: string[] = []
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url)
    if (url.startsWith('/bom/forecasts/daily/')) return Promise.resolve(Response.json({ fcst: { daily: [day(tomorrow, { temp_max_cel: 20 })] } }))
    if (url === `/bom/forecasts/texts/${PLACES[0].district}`) return Promise.resolve(Response.json({ fcst: { daily: [{ date_utc: tomorrow, atm: { surf_air: { weather: { public_district_text: 'Fine.' } } } }] } }))
    return Promise.resolve(new Response('', { status: 403 }))
  })
  const weather = await fetchWeather(PLACES[0])
  expect(weather).toMatchObject({ now: null, rainYesterday: null, days: [{ max: 20, text: 'Fine.' }] })
  expect(asked).toContain('/bom/observations/94029')
  await fetchWeather(PLACES[0])
  expect(asked.filter((u) => u.startsWith('/bom/forecasts/daily/'))).toHaveLength(1)
})

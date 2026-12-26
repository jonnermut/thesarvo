import type { Place } from './places'

/**
 * Our CloudFront pass-through to the Bureau's API (scripts/edge/bom.js), cached 10 minutes: the Bureau refuses requests from other sites' pages.
 * The API is undocumented, so everything read from it may be missing.
 */
const API = '/bom'

export type Day = { date: string; icon: string; min: number | null; max: number | null; short: string; text: string; rainChance: number | null; rainMax: number | null; fire: string; humMin: number | null; humMax: number | null; deltaMax: number | null }
export type Observation = { temp: number | null; feels: number | null; wind: number | null; windDir: string; gust: number | null; rain: number | null; humidity: number | null; deltaT: number | null; station: string; stationId: string; at: string }
export type Swell = { height: number; period: number | null; dir: string }
export type Weather = { days: Day[]; now: Observation | null; rainYesterday: number | null; swell: Swell | null }

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null ? (v as Json) : {})
const num = (v: unknown) => (typeof v === 'number' ? v : null)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

/**
 * Delta-T: air temperature minus wet-bulb temperature (°C), the usual measure of how fast things dry (and how well spray droplets survive).
 * Under about 8 it is humid and slow to dry, 2 to 8 is the comfortable range for spraying, over 10 is very dry. The wet bulb is Stull's (2011)
 * fit from temperature and relative humidity, good to about 0.3° at sea level.
 */
export function deltaT(temp: number | null, humidity: number | null): number | null {
  if (temp === null || humidity === null || humidity < 1 || humidity > 100) return null
  const wet = temp * Math.atan(0.151977 * Math.sqrt(humidity + 8.313659)) + Math.atan(temp + humidity) - Math.atan(humidity - 1.676331) + 0.00391838 * humidity ** 1.5 * Math.atan(0.023101 * humidity) - 4.686035
  return Math.max(0, Math.round((temp - wet) * 10) / 10)
}

/** The Bureau gives the last day of the week no icon or text, only temperatures and a rain chance; the chance is all there is to draw from. */
const iconFromRain = (chance: number | null) => (chance === null ? '' : chance >= 50 ? 'shower' : chance >= 25 ? 'partly_cloudy' : 'mostly_sunny')

const TZ = 'Australia/Hobart'
const localDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
/** The object at `path` below `v`; empty when anything on the way is missing. */
const at = (v: unknown, ...path: string[]) => path.reduce<Json>((o, k) => obj(o[k]), obj(v))

/** The Bureau's numbered weather pictures, as the names `iconKind` knows. */
const ICONS: Record<number, string> = {
  1: 'sunny', 2: 'clear', 3: 'partly_cloudy', 4: 'cloudy', 6: 'haze', 8: 'light_rain', 9: 'windy', 10: 'fog', 11: 'shower', 12: 'rain',
  13: 'dusty', 14: 'frost', 15: 'snow', 16: 'storm', 17: 'light_shower', 18: 'heavy_shower', 19: 'tropical_cyclone',
}

/**
 * The daily forecast for a grid cell, one entry per day (about a week), from today on: an issue from last night still starts at yesterday.
 * The words come separately (`parseTexts`).
 */
export function parseDays(body: unknown, now = new Date()): Day[] {
  const today = localDay(now.toISOString())
  return list(at(body, 'fcst').daily).map((d): Day => {
    const air = at(d, 'atm', 'surf_air')
    const rain = at(air, 'precip')
    const chance = num(rain.any_probability_percent)
    return {
      date: str(obj(d).date_utc),
      icon: ICONS[num(at(air, 'weather').icon_code) ?? 0] ?? iconFromRain(chance),
      min: num(air.temp_min_cel),
      max: num(air.temp_max_cel),
      short: '',
      text: '',
      rainChance: chance,
      // The upper end of the Bureau's "2 to 8 mm": the amount with a one in four chance of being passed.
      rainMax: num(rain.exceeding_25percentchance_total_mm),
      fire: '',
      humMin: null,
      humMax: null,
      deltaMax: null,
    }
  }).filter((d) => d.date && localDay(d.date) >= today)
}

export type Words = { short: string; text: string; fire: string }

/** The written forecast for a town or a district, keyed by Tasmanian date. Few towns have more than a few words; districts have a paragraph. */
export function parseTexts(body: unknown): Map<string, Words> {
  const days = new Map<string, Words>()
  for (const d of list(at(body, 'fcst').daily)) {
    const date = str(obj(d).date_utc)
    if (!date) continue
    const words = at(d, 'atm', 'surf_air', 'weather')
    const fire = at(d, 'terr', 'surf_land', 'fire_danger')
    days.set(localDay(date), {
      short: str(words.precis_text),
      text: str(words.locality_text) || str(words.public_district_text),
      fire: str(fire.locality_text) || str(at(fire, 'rating').public_district_code),
    })
  }
  return days
}

/** The hourly forecast (about a week) folded into each day's humidity range and its highest delta-T, keyed by Tasmanian date. */
export function parseHourly(body: unknown): Map<string, { humMin: number; humMax: number; deltaMax: number | null }> {
  const days = new Map<string, { humMin: number; humMax: number; deltaMax: number | null }>()
  for (const h of list(obj(body).fcst).flatMap((d) => list(obj(d)['1hourly']))) {
    const time = str(obj(h).time_utc)
    const air = at(h, 'atm', 'surf_air')
    const hum = num(air.hum_relative_percent)
    if (!time || hum === null) continue
    const key = localDay(time)
    const dt = deltaT(num(air.temp_cel), hum)
    const d = days.get(key)
    days.set(key, { humMin: Math.min(d?.humMin ?? hum, hum), humMax: Math.max(d?.humMax ?? hum, hum), deltaMax: dt === null ? (d?.deltaMax ?? null) : Math.max(d?.deltaMax ?? dt, dt) })
  }
  return days
}

/** Metres a second to whole km/h. */
const kmh = (v: unknown) => (typeof v === 'number' ? Math.round(v * 3.6) : null)

export function parseObservation(body: unknown): Observation | null {
  const d = at(body, 'obs')
  if (!Object.keys(d).length) return null
  const temp = at(d, 'temp')
  const wind = at(d, 'wind')
  const station = at(body, 'stn', 'identity')
  const id = num(station.bom_stn_num)
  return {
    temp: num(temp.dry_bulb_1min_cel),
    feels: num(temp.apparent_1min_cel),
    wind: kmh(wind.speed_10m_mps),
    windDir: str(wind.dirn_10m_ord),
    gust: kmh(wind.gust_speed_10m_mps),
    rain: num(at(d, 'precip').since_0900lct_total_mm),
    humidity: num(temp.rel_hum_percent),
    deltaT: deltaT(num(temp.dry_bulb_1min_cel), num(temp.rel_hum_percent)),
    station: str(station.bom_stn_name),
    stationId: id === null ? '' : String(id).padStart(6, '0'),
    at: str(d.datetime_utc),
  }
}

/**
 * Yesterday's rain in mm at the place, from Open-Meteo's daily total (the Bureau's API only has rain since 9 am today); null when it has no figure.
 * It is a model of the finished day (rounded to a tenth), not a gauge reading, so the page says so.
 */
export function parseYesterdayRain(body: unknown): number | null {
  const daily = obj(obj(body).daily)
  const rain = daily.precipitation_sum
  return Array.isArray(rain) ? num(rain[0]) : null
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']

/** The swell now, from Open-Meteo's marine model: height in metres, period in seconds and the compass point it comes from; null without a height. */
export function parseSwell(body: unknown): Swell | null {
  const cur = obj(obj(body).current)
  const height = num(cur.swell_wave_height) ?? num(cur.wave_height)
  if (height === null) return null
  const deg = num(cur.swell_wave_direction) ?? num(cur.wave_direction)
  return { height, period: num(cur.swell_wave_period) ?? num(cur.wave_period), dir: deg === null ? '' : COMPASS[Math.round(deg / 22.5) % 16] }
}

/** One request per address for as long as the page lives: places share a district's words, and the small tiles share the cards' forecasts. */
const asked = new Map<string, Promise<unknown>>()
function get(url: string): Promise<unknown> {
  let answer = asked.get(url)
  if (!answer) {
    answer = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`${res.status} ${url}`)
      return res.json() as Promise<unknown>
    })
    asked.set(url, answer)
    answer.catch(() => asked.delete(url))
  }
  return answer
}

/** Only the forecast's numbers and pictures: all a small tile needs, in one request. */
export const fetchDays = (p: Place) => get(`${API}/forecasts/daily/${p.grid}`).then((b) => parseDays(b))

/** The Bureau's figures through our cache at CloudFront (no Lambda); yesterday's rain and the swell straight from Open-Meteo. */
export async function fetchWeather(p: Place): Promise<Weather> {
  const optional = (url: string) => get(url).catch(() => null)
  const [days, town, district, now, hourly, past, sea] = await Promise.all([
    fetchDays(p),
    optional(`${API}/forecasts/texts/${p.town}`),
    optional(`${API}/forecasts/texts/${p.district}`),
    optional(`${API}/observations/${p.station}`),
    optional(`${API}/forecasts/1hourly/${p.grid}`),
    optional(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lng}&daily=precipitation_sum&past_days=1&forecast_days=1&timezone=${encodeURIComponent(TZ)}`),
    p.sea ? optional(`https://marine-api.open-meteo.com/v1/marine?latitude=${p.sea.lat}&longitude=${p.sea.lng}&current=wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction&timezone=${encodeURIComponent(TZ)}`) : null,
  ])
  const byDay = parseHourly(hourly)
  const local = parseTexts(town)
  const wide = parseTexts(district)
  return {
    days: days.map((d) => {
      const key = localDay(d.date)
      const own = local.get(key)
      const around = wide.get(key)
      return { ...d, ...byDay.get(key), short: own?.short || around?.short || '', text: own?.text || around?.text || '', fire: own?.fire || around?.fire || '' }
    }),
    now: parseObservation(now),
    rainYesterday: parseYesterdayRain(past),
    swell: parseSwell(sea),
  }
}

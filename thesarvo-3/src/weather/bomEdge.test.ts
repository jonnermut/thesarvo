import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'

type Values = Record<string, { value: string }>
type Req = { uri: string; querystring: Values; headers: Values }
type Res = Partial<Req> & { statusCode?: number }

async function run(uri: string, querystring: Values = {}, headers: Values = {}): Promise<Res> {
  const src = await readFile('scripts/edge/bom.js', 'utf8')
  const handler = new Function(`${src}\nreturn handler`)() as (e: { request: Req }) => Res
  return handler({ request: { uri, querystring, headers } })
}

const url = (r: Res) => `${r.uri}?${Object.entries(r.querystring ?? {}).map(([k, v]) => `${k}=${v.value}`).join('&')}`

it('maps the weather paths to the Bureau, whatever query the caller adds', async () => {
  const junk = { bust: { value: '1' } }
  expect(url(await run('/bom/forecasts/daily/593/42', junk))).toBe('/apikey/v1/forecasts/daily/593/42?timezone=Australia%2FHobart')
  expect(url(await run('/bom/forecasts/1hourly/604/98'))).toBe('/apikey/v1/forecasts/1hourly/604/98?timezone=Australia%2FHobart')
  expect(url(await run('/bom/forecasts/texts/TAS_PT021'))).toBe('/apikey/v1/forecasts/texts?aac=TAS_PT021&timezone=Australia%2FHobart')
  expect(url(await run('/bom/forecasts/texts/TAS_PW006'))).toBe('/apikey/v1/forecasts/texts?aac=TAS_PW006&timezone=Australia%2FHobart')
  expect(url(await run('/bom/observations/94029', junk))).toBe('/apikey/v1/observations/latest/94029/atm/surf_air?include_qc_results=false')
})

it('does not say which site asked', async () => {
  const headers = { origin: { value: 'https://thesarvo.com' }, referer: { value: 'https://thesarvo.com/g/' }, accept: { value: '*/*' } }
  expect(Object.keys((await run('/bom/observations/94029', {}, headers)).headers ?? {})).toEqual(['accept'])
})

it('answers 400, never 404, to anything else', async () => {
  for (const uri of ['/bom/', '/bom/locations/places/search', '/bom/forecasts/daily/100/100', '/bom/forecasts/texts/NSW_PT001', '/bom/observations/94029/x', '/bom/forecasts/daily/593/42/..']) {
    expect((await run(uri)).statusCode, uri).toBe(400)
  }
})

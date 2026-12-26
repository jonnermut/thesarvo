/**
 * `grid` is the Bureau's forecast cell ("x/y"), `town` and `district` its codes for the written forecasts and `station` the number of the nearest
 * weather station that reports (not the WMO number). Sand River borrows Orford's words and Campania's readings, the Tasman Peninsula Port Arthur's words.
 * `bom` is the name of the place on the Bureau's site (bom.gov.au/places/tas/<bom>/forecast/), `swell` marks coast with a swell worth reading, read at `sea`: a point offshore, since the wave model has no value on land. */
export type Place = { name: string; note: string; bom: string; grid: string; town: string; district: string; station: string; lat: number; lng: number; swell?: boolean; sea?: { lat: number; lng: number } }

/** Where climbers go, in the order of the guide's regions: south east, west, east, north east. */
export const PLACES: Place[] = [
  { name: 'Hobart', note: 'Southern crags', bom: 'hobart', grid: '593/42', town: 'TAS_PT021', district: 'TAS_PW006', station: '94029', lat: -42.8826, lng: 147.3257 },
  { name: 'Kunanyi / Mt Wellington', note: 'The Organ Pipes, Sphinx, Lost World', bom: 'wellington-park', grid: '591/42', town: 'TAS_PT039', district: 'TAS_PW006', station: '94087', lat: -42.8957, lng: 147.2371 },
  { name: 'Tasman Peninsula', note: 'Fortescue Bay, Cape Raoul, Cape Pillar and Mt Brown', bom: 'cape-pillar', grid: '603/36', town: 'TAS_PT042', district: 'TAS_PW006', station: '94155', lat: -43.237, lng: 148, swell: true, sea: { lat: -43.25, lng: 148.1 } },
  { name: 'Southwest', note: 'Adamsfield, Frenchmans Cap, Federation Peak, Gordon Gorge', bom: 'strathgordon', grid: '571/45', town: 'TAS_PT053', district: 'TAS_PW009', station: '97083', lat: -42.7677, lng: 146.0461 },
  { name: 'Strahan', note: 'The west coast', bom: 'strahan', grid: '559/57', town: 'TAS_PT052', district: 'TAS_PW009', station: '97072', lat: -42.1558, lng: 145.3267 },
  { name: 'Sand River', note: 'Sand River, near Buckland', bom: 'buckland', grid: '599/48', town: 'TAS_PT040', district: 'TAS_PW003', station: '94212', lat: -42.607, lng: 147.7174 },
  { name: 'Freycinet', note: 'Whitewater Wall, the Hazards, Bicheno', bom: 'coles-bay', grid: '609/58', town: 'TAS_PT116', district: 'TAS_PW003', station: '92114', lat: -42.1207, lng: 148.2406, swell: true, sea: { lat: -42.18, lng: 148.38 } },
  { name: 'Launceston', note: 'Cataract Gorge, Duck Reach, Hillwood', bom: 'launceston', grid: '590/71', town: 'TAS_PT026', district: 'TAS_PW004', station: '91237', lat: -41.4376, lng: 147.135 },
  { name: 'Ben Lomond', note: 'Frews Flutes, Stacks Bluff', bom: 'ben-lomond', grid: '598/69', town: 'TAS_PT142', district: 'TAS_PW002', station: '92163', lat: -41.5594, lng: 147.6819 },
  { name: 'Flinders Island', note: 'Killiecrankie, Strzelecki', bom: 'whitemark', grid: '604/98', town: 'TAS_PT016', district: 'TAS_PW001', station: '99005', lat: -40.12, lng: 148.0154 },
]

export const bomStationUrl = (id: string) => `https://www.bom.gov.au/weatherstation/australia/tasmania/${id}`
export const bomForecastUrl = (p: Place) => `https://www.bom.gov.au/places/tas/${p.bom}/forecast/`
export const swellUrl = (p: Place) => `https://www.windy.com/-Waves-waves?waves,${p.lat},${p.lng},9`
export const WEATHER_PAGE_ID = '387'

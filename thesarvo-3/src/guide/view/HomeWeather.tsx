import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { fetchDays } from '#/weather/bom'
import type { Day } from '#/weather/bom'
import { iconKind, WeatherIcon } from '#/weather/icons'
import { PLACES } from '#/weather/places'
import type { Place } from '#/weather/places'
import { deg, PlaceCard } from '#/weather/WeatherPanel'
import { useRotation } from './useRotation'

const WEATHER_SECONDS = 8
const KEY = 'thesarvo.weather'
/** Where the card's last height is kept, for the wide layout and the narrow one apart. */
const heightKey = () => `${KEY}.height.${window.innerWidth >= 1024 ? 'wide' : 'narrow'}`

/** The place a reader last picked, if any: the rotation starts there on their next visit. */
function remembered() {
  try {
    return PLACES.findIndex((p) => p.name === localStorage.getItem(KEY))
  } catch {
    return -1
  }
}

/**
 * One place's weather as a card among the contents cards, rotating through the Weather page's places.
 * Every place's card sits in the same grid cell (the ones not showing invisible), so the card is always as tall as the tallest and the grid does not jump as it rotates;
 * a place's card mounts when its turn is near (the one showing, then the next), so a short visit asks about two places, not ten.
 * Hovering (or focusing) the card stops the rotation and opens a strip of every place below the card (over the cards beneath, not the forecast), each with today's high; picking one shows it,
 * remembers it, and carries the rotation on from there.
 */
export function HomeWeather() {
  const { at, held, hold, go, step } = useRotation(PLACES.length, WEATHER_SECONDS)
  useEffect(() => {
    const i = remembered()
    if (i >= 0) go(i)
  }, [go])
  // Which cards have mounted. The next one follows a moment later, so it is ready when the rotation reaches it.
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set())
  useEffect(() => {
    setSeen((s) => new Set(s).add(at))
    const t = setTimeout(() => setSeen((s) => new Set(s).add((at + 1) % PLACES.length)), 1500)
    return () => clearTimeout(t)
  }, [at])
  // The card is small until the Bureau answers: keep the height it reached last time, so the cards beside and below do not jump (a different width reserves a little wrongly; the card still grows or shrinks to its content).
  const grid = useRef<HTMLDivElement>(null)
  const [reserved, setReserved] = useState<number>()
  useEffect(() => {
    const el = grid.current
    if (!el) return
    try {
      setReserved(Number(localStorage.getItem(heightKey())) || undefined)
    } catch {
      /* storage unavailable: nothing is reserved */
    }
    const ro = new ResizeObserver(() => {
      try {
        if (el.offsetHeight > 200) localStorage.setItem(heightKey(), String(el.offsetHeight))
      } catch {
        /* storage unavailable: no height is kept */
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pick = (i: number) => {
    go(i)
    try {
      localStorage.setItem(KEY, PLACES[i].name)
    } catch {
      /* storage unavailable: the pick lasts until the page closes */
    }
  }
  const footer = (
    <p className="flex items-center justify-between gap-3 border-t border-line pt-2 text-[13px]">
      <button type="button" onClick={() => step(1)} className="text-link hover:underline">
        Next area
      </button>
      <span className="flex gap-1" aria-hidden>
        {PLACES.map((p, i) => (
          <span key={p.name} className={`size-1.5 rounded-full ${i === at ? 'bg-link' : 'bg-line'}`} />
        ))}
      </span>
      <Link to="/g/$" params={{ _splat: 'more/weather' }} className="text-link hover:underline">
        All areas
      </Link>
    </p>
  )
  return (
    <li aria-label="Weather" className="relative min-w-0" {...hold}>
      <div ref={grid} className="grid lg:min-h-[39rem]" style={{ minHeight: reserved }}>
        {PLACES.map((p, i) => (
          (seen.has(i) || i === at) && (
            <div key={p.name} className={`col-start-1 row-start-1 ${i === at ? '' : 'invisible'}`} aria-hidden={i !== at} inert={i !== at}>
              <PlaceCard place={p} footer={footer} />
            </div>
          )
        ))}
      </div>
      {held && (
        <div className="card absolute inset-x-0 top-full z-10 -mt-1 p-2 shadow-lg">
          <ul className="grid grid-cols-5 gap-1">
            {PLACES.map((p, i) => (
              <Tile key={p.name} place={p} current={i === at} onPick={() => pick(i)} />
            ))}
          </ul>
          <p className="mt-1.5 text-center text-[12px] text-muted">Pick an area to start there</p>
        </div>
      )}
    </li>
  )
}

/** A place's icon and high for today. The daily forecasts load when the strip first opens, then stay cached. */
function Tile({ place, current, onPick }: { place: Place; current: boolean; onPick: () => void }) {
  const [days, setDays] = useState<Day[]>()
  useEffect(() => {
    let live = true
    fetchDays(place).then(
      (d) => live && setDays(d),
      () => {},
    )
    return () => {
      live = false
    }
  }, [place])
  const today = days?.[0]
  const kind = today && iconKind(today.icon)
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-current={current}
        className={`flex h-full w-full flex-col items-center rounded px-0.5 py-1 text-center hover:bg-paper ${current ? 'bg-paper ring-1 ring-link' : ''}`}
      >
        <span className="grid h-6 place-items-center">{kind ? <WeatherIcon kind={kind} className="size-6" /> : null}</span>
        <span className="text-xs font-semibold">{today ? deg(today.max) : '–'}</span>
        <span className="line-clamp-2 text-[10px] leading-tight text-muted">{place.name.split(' / ')[0]}</span>
      </button>
    </li>
  )
}

import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { fetchDays } from '#/weather/bom'
import type { Day } from '#/weather/bom'
import { iconKind, WeatherIcon } from '#/weather/icons'
import { PLACES } from '#/weather/places'
import type { Place } from '#/weather/places'
import { deg, PlaceCard } from '#/weather/WeatherPanel'

const KEY = 'thesarvo.weather'
/** Where the card's last height is kept, for the wide layout and the narrow one apart. */
const heightKey = () => `${KEY}.height.${window.innerWidth >= 1024 ? 'wide' : 'narrow'}`

/** The place a reader last picked, as an index into PLACES; -1 when they never have. */
function remembered() {
  try {
    return PLACES.findIndex((p) => p.name === localStorage.getItem(KEY))
  } catch {
    return -1
  }
}

/**
 * One place's weather as a card among the contents cards: Hobart until the reader picks another, which is remembered.
 * Loading the home page asks about that one place only. "Change area" opens a strip of every place below the card
 * (over the cards beneath, not the forecast), each with today's high.
 */
export function HomeWeather() {
  // Unknown until the page is up: the built page cannot know the choice, and showing a default first would fetch it for nothing.
  const [at, setAt] = useState<number>()
  useEffect(() => setAt(Math.max(remembered(), 0)), [])
  const [choosing, setChoosing] = useState(false)
  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!choosing) return
    const outside = (e: PointerEvent) => !card.current?.contains(e.target as Node) && setChoosing(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setChoosing(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [choosing])
  // The card is small until the Bureau answers: hold the height it had last time until then, so the cards beside and below do not jump.
  const [settled, setSettled] = useState<string>()
  const loading = at === undefined || settled !== PLACES[at].name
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
    setAt(i)
    setChoosing(false)
    setReserved(grid.current?.offsetHeight) // Hold the card still while the new place loads.
    try {
      localStorage.setItem(KEY, PLACES[i].name)
    } catch {
      /* storage unavailable: the pick lasts until the page closes */
    }
  }
  const footer = (
    <p className="flex items-center justify-between gap-3 border-t border-line pt-2 text-[13px]">
      <button type="button" onClick={() => setChoosing((c) => !c)} aria-expanded={choosing} className="text-link hover:underline">
        Change area
      </button>
      <Link to="/g/$" params={{ _splat: 'more/weather' }} className="text-link hover:underline">
        All forecasts
      </Link>
    </p>
  )
  return (
    <li ref={card} aria-label="Weather" className="relative min-w-0">
      <div ref={grid} className="grid lg:min-h-[39rem]" style={{ minHeight: loading ? reserved : undefined }}>
        {at === undefined ? <div className="card p-3 text-sm text-muted">Weather…</div> : <PlaceCard key={PLACES[at].name} place={PLACES[at]} footer={footer} onSettled={setSettled} />}
      </div>
      {choosing && (
        <div className="card absolute inset-x-0 top-full z-10 -mt-1 p-2 shadow-lg">
          <ul className="grid grid-cols-5 gap-1">
            {PLACES.map((p, i) => (
              <Tile key={p.name} place={p} current={i === at} onPick={() => pick(i)} />
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

/** A place's icon and high for today. The daily forecasts load only when the strip is opened, then stay cached. */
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

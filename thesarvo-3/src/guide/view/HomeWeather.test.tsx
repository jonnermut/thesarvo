import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PLACES } from '#/weather/places'
import { HomeWeather } from './HomeWeather'

vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <a href="/g/more/weather">{children}</a> }))

const asked: string[] = []
const daily = () => asked.filter((u) => u.startsWith('/bom/forecasts/daily/'))
const strahan = PLACES.findIndex((p) => p.name === 'Strahan')

beforeEach(() => {
  asked.length = 0
  localStorage.clear()
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url)
    return Promise.resolve(new Response('', { status: 400 }))
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('loads only the remembered place', async () => {
  localStorage.setItem('thesarvo.weather', 'Strahan')
  render(<HomeWeather />)
  await screen.findByText(/could not be loaded/)
  expect(screen.getByRole('heading').textContent).toBe('Strahan')
  expect(daily()).toEqual([`/bom/forecasts/daily/${PLACES[strahan].grid}`])
})

it('holds the last height only until the forecast has arrived or failed', async () => {
  localStorage.setItem('thesarvo.weather.height.wide', '900')
  localStorage.setItem('thesarvo.weather.height.narrow', '900')
  const { container } = render(<HomeWeather />)
  const grid = container.querySelector<HTMLElement>('li > div')
  expect(grid?.style.minHeight).toBe('900px')
  await screen.findByText(/could not be loaded/)
  expect(grid?.style.minHeight).toBe('')
})

it('starts at Hobart, then shows and remembers the place picked', async () => {
  render(<HomeWeather />)
  await screen.findByText(/could not be loaded/)
  expect(daily()).toEqual([`/bom/forecasts/daily/${PLACES[0].grid}`])
  fireEvent.click(screen.getByRole('button', { name: 'Change area' }))
  fireEvent.click(screen.getByRole('button', { name: /Strahan/ }))
  expect(screen.getByRole('heading').textContent).toBe('Strahan')
  expect(screen.queryByRole('list')).toBeNull()
  expect(localStorage.getItem('thesarvo.weather')).toBe('Strahan')
})

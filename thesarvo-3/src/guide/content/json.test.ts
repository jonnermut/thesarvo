import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it } from 'vitest'
import { JsonContentSource, guideFiles } from './json'

it('reads the content repo layout', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'content-'))
  await mkdir(path.join(dir, 'pages', '2'), { recursive: true })
  await writeFile(path.join(dir, 'index.json'), JSON.stringify({ id: 1, title: 'Root', children: [{ id: 2, title: 'A Crag', children: [] }] }))
  await writeFile(
    path.join(dir, 'pages', '2', 'guide.json'),
    JSON.stringify({ id: '2', guideStars: '', nodes: [{ type: 'image', id: 'x', src: 'topo.jpg', paths: [], rects: [] }] }),
  )
  const source = new JsonContentSource(dir)
  const root = await source.getIndex()
  expect(root.children[0]).toMatchObject({ path: 'a-crag', isGuide: true })
  expect((await source.getGuide('2'))?.id).toBe('2')
  expect(await source.getGuide('../x')).toBeNull()
  expect(await source.listImages('2')).toEqual(['topo.jpg'])
})

it('counts only the page folders with a guide.json as guides', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'content-'))
  await mkdir(path.join(dir, 'pages', '2'), { recursive: true })
  await mkdir(path.join(dir, 'pages', '3'), { recursive: true })
  await writeFile(path.join(dir, 'pages', '2', 'guide.json'), '{}')
  await writeFile(path.join(dir, 'pages', '3', 'page.html'), '<p>x</p>')
  expect(await guideFiles(path.join(dir, 'pages'))).toEqual(new Set(['2.xml']))
  expect(await guideFiles(path.join(dir, 'missing'))).toEqual(new Set())
})

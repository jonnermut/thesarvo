// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ForumPage } from './ForumPage'

// The site build prerenders the forum page, where there is no window.
it('renders the signed-out forum page without a window', () => {
  expect(renderToString(<ForumPage go={() => {}} />)).toContain('The forum is for signed-in members.')
})

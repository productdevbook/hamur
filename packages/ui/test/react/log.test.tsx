import { afterEach, expect, it } from 'vitest'
import { Log, LogViewport, LogContent, LogItem, LogJumpToEnd } from '../../react/log.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('places the jump action outside the keyboard scroll area', async () => {
  const root = await render(
    <Log defaultFollowing={false}>
      <LogViewport aria-label="Build">
        <LogContent>
          <LogItem>Ready</LogItem>
        </LogContent>
      </LogViewport>
      <LogJumpToEnd />
    </Log>,
  )
  const viewport = root.querySelector('[role="log"]')!
  expect(viewport.getAttribute('tabindex')).toBe('0')
  expect(viewport.querySelector('[data-slot="log-item"]')?.textContent).toBe('Ready')
  expect(viewport.nextElementSibling?.tagName).toBe('BUTTON')
})

import { afterEach, expect, it } from 'vitest'
import {
  Citation,
  CitationTrigger,
  CitationList,
  CitationListItem,
  CitationBackLink,
} from '../../react/citation.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('links the source back to its numbered marker', async () => {
  const root = await render(
    <Citation sources={[{ id: 'one', title: 'Source' }]} references={['one']}>
      <CitationTrigger sources="one" />
      <CitationList>
        <CitationListItem source="one">
          Source
          <CitationBackLink />
        </CitationListItem>
      </CitationList>
    </Citation>,
  )
  const marker = root.querySelector('button')!
  expect(marker.textContent).toContain('1')
  expect(root.querySelector('a')?.getAttribute('href')).toBe('#' + marker.id)
})

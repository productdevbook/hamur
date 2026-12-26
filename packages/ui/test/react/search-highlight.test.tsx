import { afterEach, expect, it } from 'vitest'
import {
  SearchHighlight,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
} from '../../react/search-highlight.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('styles both highlight names and accepts a navigation button size', async () => {
  await render(
    <SearchHighlight defaultQuery="bread">
      <SearchHighlightCount />
      <SearchHighlightNext size="icon">Next</SearchHighlightNext>
      <SearchHighlightContent>Fresh bread</SearchHighlightContent>
    </SearchHighlight>,
  )
  const content = slot('search-highlight-content')!
  expect(content.classList.contains('[&::highlight(search-highlight)]:bg-secondary')).toBe(true)
  expect(content.classList.contains('[&::highlight(search-highlight-current)]:bg-primary')).toBe(
    true,
  )
  expect(slot('search-highlight-next')!.classList.contains('size-9')).toBe(true)
})

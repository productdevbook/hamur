import {
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightRoot,
  SearchHighlightSearch,
} from '../../../../src/search-highlight'
import type { PartDef } from '../../renderer'

export const SearchHighlight = {
  Root: {
    kind: 'part',
    directive: SearchHighlightRoot,
    tag: 'div',
    outputs: {
      onQueryChange: ['queryChange', (event) => [event.query, event.details]],
      onIndexChange: ['indexChange', (event) => [event.index, event.details]],
      onCountChange: ['countChange', (event) => [event.value, event.details]],
      onReveal: ['reveal', (event) => [event.value]],
    },
  } satisfies PartDef,
  Search: {
    kind: 'part',
    directive: SearchHighlightSearch,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: SearchHighlightContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Count: {
    kind: 'part',
    directive: SearchHighlightCount,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Previous: {
    kind: 'part',
    directive: SearchHighlightPrevious,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Next: {
    kind: 'part',
    directive: SearchHighlightNext,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}

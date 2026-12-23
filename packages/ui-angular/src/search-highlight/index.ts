import {
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightRoot,
} from './parts'
import { SearchHighlightSearch } from './searchHighlightSearch'

export {
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightRoot,
  SearchHighlightSearch,
}
export type {
  SearchHighlightContentState,
  SearchHighlightCountState,
  SearchHighlightNextState,
  SearchHighlightPreviousState,
  SearchHighlightRootState,
} from './parts'
export type { SearchHighlightSearchState } from './searchHighlightSearch'
export type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
} from '@hamur/ui-core'
export type { SearchHighlightActions as SearchHighlightRootActions } from '@hamur/ui-dom/search-highlight'

/** Every part of the search highlight, for `imports: [SearchHighlight]`. */
export const SearchHighlight = [
  SearchHighlightRoot,
  SearchHighlightSearch,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightPrevious,
  SearchHighlightNext,
] as const

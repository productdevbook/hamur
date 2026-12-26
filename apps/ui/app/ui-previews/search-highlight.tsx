import { SearchFieldInput } from '@hamur/ui/react/search-field'
import {
  SearchHighlight,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightSearch,
} from '@hamur/ui/react/search-highlight'

export default function SearchHighlightDemo() {
  return (
    <SearchHighlight defaultQuery="bread" className="max-w-80">
      <SearchHighlightSearch>
        <SearchFieldInput aria-label="Find in note" className="px-2.5" />
      </SearchHighlightSearch>
      <SearchHighlightCount />
      <SearchHighlightPrevious>↑</SearchHighlightPrevious>
      <SearchHighlightNext>↓</SearchHighlightNext>
      <SearchHighlightContent>
        <p dir="auto">
          Let the bread cool on a rack. Wrap the bread in a clean towel before storing it.
        </p>
      </SearchHighlightContent>
    </SearchHighlight>
  )
}

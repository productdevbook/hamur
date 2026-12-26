import { Component } from '@angular/core'
import { SearchFieldInput } from '@hamur/ui/angular/search-field/search-field'
import {
  SearchHighlight,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightSearch,
} from '@hamur/ui/angular/search-highlight/search-highlight'

@Component({
  selector: 'ui-search-highlight-demo',
  imports: [
    SearchFieldInput,
    SearchHighlight,
    SearchHighlightContent,
    SearchHighlightCount,
    SearchHighlightNext,
    SearchHighlightPrevious,
    SearchHighlightSearch,
  ],
  template: `
    <div uiSearchHighlight defaultQuery="bread" class="max-w-80">
      <div uiSearchHighlightSearch>
        <input uiSearchFieldInput aria-label="Find in note" class="px-2.5" />
      </div>
      <div uiSearchHighlightCount></div>
      <button uiSearchHighlightPrevious>↑</button>
      <button uiSearchHighlightNext>↓</button>
      <div uiSearchHighlightContent>
        <p dir="auto">
          Let the bread cool on a rack. Wrap the bread in a clean towel before storing it.
        </p>
      </div>
    </div>
  `,
})
export default class Example {}

import { Component } from '@angular/core'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'
import { SearchField } from '@hamur/ui-angular/search-field'
import { SearchHighlight } from '@hamur/ui-angular/search-highlight'

@Component({
  selector: 'search-highlight-folded-example',
  imports: [CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger, SearchField, SearchHighlight],
  template: `
    <div hamurSearchHighlightRoot class="find-box">
      <div class="find-bar">
        <div hamurSearchHighlightSearch class="find-field">
          <input
            hamurSearchFieldInput
            class="input find-input"
            aria-label="Find in the answers"
            placeholder="Find, for example rye"
          />
          <button hamurSearchFieldClear class="find-clear">×</button>
        </div>
        <div hamurSearchHighlightCount class="find-count"></div>
        <button hamurSearchHighlightPrevious class="button find-step">↑</button>
        <button hamurSearchHighlightNext class="button find-step">↓</button>
      </div>
      <div hamurSearchHighlightContent class="find-document">
        <p>We bake rye and wheat every morning except Monday.</p>
        <div hamurCollapsibleRoot class="find-fold">
          <button hamurCollapsibleTrigger class="button">Ordering</button>
          <div hamurCollapsiblePanel [hiddenUntilFound]="true">
            <p>Order a whole rye loaf by noon and collect it the next day.</p>
          </div>
        </div>
        <details class="find-fold">
          <summary>Allergens</summary>
          <p>Every loaf contains gluten; the rye tin loaf also contains sesame.</p>
        </details>
      </div>
    </div>
  `,
})
export default class Example {}

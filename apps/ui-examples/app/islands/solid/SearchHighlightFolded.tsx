import { Collapsible } from '@hamur/ui-solid/collapsible'
import { SearchField } from '@hamur/ui-solid/search-field'
import { SearchHighlight } from '@hamur/ui-solid/search-highlight'

export default function SearchHighlightFoldedExample() {
  return (
    <SearchHighlight.Root class="find-box">
      <div class="find-bar">
        <SearchHighlight.Search class="find-field">
          <SearchField.Input
            class="input find-input"
            aria-label="Find in the answers"
            placeholder="Find, for example rye"
          />
          <SearchField.Clear class="find-clear">×</SearchField.Clear>
        </SearchHighlight.Search>
        <SearchHighlight.Count class="find-count" />
        <SearchHighlight.Previous class="button find-step">↑</SearchHighlight.Previous>
        <SearchHighlight.Next class="button find-step">↓</SearchHighlight.Next>
      </div>
      <SearchHighlight.Content class="find-document">
        <p>We bake rye and wheat every morning except Monday.</p>
        <Collapsible.Root class="find-fold">
          <Collapsible.Trigger class="button">Ordering</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>
            <p>Order a whole rye loaf by noon and collect it the next day.</p>
          </Collapsible.Panel>
        </Collapsible.Root>
        <details class="find-fold">
          <summary>Allergens</summary>
          <p>Every loaf contains gluten; the rye tin loaf also contains sesame.</p>
        </details>
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}

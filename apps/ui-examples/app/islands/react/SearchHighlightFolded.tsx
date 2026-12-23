import { Collapsible } from '@hamur/ui-react/collapsible'
import { SearchField } from '@hamur/ui-react/search-field'
import { SearchHighlight } from '@hamur/ui-react/search-highlight'

export default function SearchHighlightFoldedExample() {
  return (
    <SearchHighlight.Root className="find-box">
      <div className="find-bar">
        <SearchHighlight.Search className="find-field">
          <SearchField.Input
            className="input find-input"
            aria-label="Find in the answers"
            placeholder="Find, for example rye"
          />
          <SearchField.Clear className="find-clear">×</SearchField.Clear>
        </SearchHighlight.Search>
        <SearchHighlight.Count className="find-count" />
        <SearchHighlight.Previous className="button find-step">↑</SearchHighlight.Previous>
        <SearchHighlight.Next className="button find-step">↓</SearchHighlight.Next>
      </div>
      <SearchHighlight.Content className="find-document">
        <p>We bake rye and wheat every morning except Monday.</p>
        <Collapsible.Root className="find-fold">
          <Collapsible.Trigger className="button">Ordering</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>
            <p>Order a whole rye loaf by noon and collect it the next day.</p>
          </Collapsible.Panel>
        </Collapsible.Root>
        <details className="find-fold">
          <summary>Allergens</summary>
          <p>Every loaf contains gluten; the rye tin loaf also contains sesame.</p>
        </details>
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}

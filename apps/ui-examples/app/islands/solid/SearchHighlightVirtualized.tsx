import { SearchField } from '@hamur/ui-solid/search-field'
import { SearchHighlight } from '@hamur/ui-solid/search-highlight'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-solid/virtualizer'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const rows = Array.from({ length: 10000 }, (_, index) => index)
const line = (index: number) =>
  `${index + 1} ${requests[index % requests.length]} ${index % 997 === 996 ? 500 : 200}`

export default function SearchHighlightVirtualizedExample() {
  const list: { current: VirtualizerActions | null } = { current: null }
  const source = {
    count: rows.length,
    getText: line,
    scrollToIndex: (index: number) => list.current?.scrollToIndex(index, { align: 'center' }),
  }
  return (
    <SearchHighlight.Root class="find-box" source={source}>
      <div class="find-bar">
        <SearchHighlight.Search class="find-field">
          <SearchField.Input
            class="input find-input"
            aria-label="Find in the requests"
            placeholder="Find, for example 500"
          />
          <SearchField.Clear class="find-clear">×</SearchField.Clear>
        </SearchHighlight.Search>
        <SearchHighlight.Count class="find-count" />
        <SearchHighlight.Previous class="button find-step">↑</SearchHighlight.Previous>
        <SearchHighlight.Next class="button find-step">↓</SearchHighlight.Next>
      </div>
      <SearchHighlight.Content>
        <Virtualizer
          actionsRef={list}
          class="find-log"
          style={{ height: '240px' }}
          role="list"
          aria-label="Server requests"
          tabindex={0}
          items={rows}
          estimatedItemHeight={24}
        >
          {(row: number, _index: number, props) => (
            <div {...props} role="listitem" class="find-row">
              {line(row)}
            </div>
          )}
        </Virtualizer>
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}

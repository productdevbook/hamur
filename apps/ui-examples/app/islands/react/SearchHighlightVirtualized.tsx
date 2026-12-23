import * as React from 'react'
import { SearchField } from '@hamur/ui-react/search-field'
import { SearchHighlight } from '@hamur/ui-react/search-highlight'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-react/virtualizer'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const rows = Array.from({ length: 10000 }, (_, index) => index)
const line = (index: number) =>
  `${index + 1} ${requests[index % requests.length]} ${index % 997 === 996 ? 500 : 200}`

export default function SearchHighlightVirtualizedExample() {
  const list = React.useRef<VirtualizerActions>(null)
  const source = React.useMemo(
    () => ({
      count: rows.length,
      getText: line,
      scrollToIndex: (index: number) => list.current?.scrollToIndex(index, { align: 'center' }),
    }),
    [],
  )
  return (
    <SearchHighlight.Root className="find-box" source={source}>
      <div className="find-bar">
        <SearchHighlight.Search className="find-field">
          <SearchField.Input
            className="input find-input"
            aria-label="Find in the requests"
            placeholder="Find, for example 500"
          />
          <SearchField.Clear className="find-clear">×</SearchField.Clear>
        </SearchHighlight.Search>
        <SearchHighlight.Count className="find-count" />
        <SearchHighlight.Previous className="button find-step">↑</SearchHighlight.Previous>
        <SearchHighlight.Next className="button find-step">↓</SearchHighlight.Next>
      </div>
      <SearchHighlight.Content>
        <Virtualizer
          actionsRef={list}
          className="find-log"
          style={{ height: 240 }}
          role="list"
          aria-label="Server requests"
          tabIndex={0}
          items={rows}
          estimatedItemHeight={24}
        >
          {(row: number, _index: number, props) => (
            <div {...props} role="listitem" className="find-row">
              {line(row)}
            </div>
          )}
        </Virtualizer>
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}

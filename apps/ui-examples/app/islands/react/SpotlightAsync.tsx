import * as React from 'react'
import { Spotlight } from '@hamur/ui-react/spotlight'
import { play } from './_play'

const pages = [
  'Getting started',
  'Installation',
  'Theming',
  'Dialog',
  'Popover',
  'Accessibility',
  'Keyboard shortcuts',
  'Server rendering',
]

// The search runs on a server: it answers after a pause and is dropped when the query moves on.
function searchPages(query: string, signal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(
      () => resolve(pages.filter((page) => page.toLowerCase().includes(query))),
      400,
    )
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

const countText = (count: number) => (count === 1 ? '1 result' : count + ' results')

export default function SpotlightAsyncExample() {
  const [query, setQuery] = React.useState('')
  const [results, setResults] = React.useState(pages)
  const [searching, setSearching] = React.useState(false)
  const [openedPage, setOpenedPage] = React.useState<string | null>(null)
  const pending = React.useRef<AbortController | null>(null)

  const search = (next: string) => {
    setQuery(next)
    pending.current?.abort()
    const needle = next.trim().toLowerCase()
    if (!needle) {
      setResults(pages)
      setSearching(false)
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setSearching(true)
    searchPages(needle, controller.signal).then(
      (found) => {
        setResults(found)
        setSearching(false)
      },
      () => {},
    )
  }

  return (
    <Spotlight.Root
      items={pages}
      filteredItems={results}
      filter={null}
      value={query}
      {...play('Root', { onValueChange: search })}
    >
      <div className="stack">
        <div className="row">
          <Spotlight.Trigger className="button" {...play('Trigger')}>
            Search pages
          </Spotlight.Trigger>
        </div>
        <p className="muted">Opened: {openedPage ?? 'none'}</p>
      </div>

      <Spotlight.Portal {...play('Portal')}>
        <Spotlight.Backdrop className="backdrop" {...play('Backdrop')} />
        <Spotlight.Popup className="dialog" {...play('Popup')}>
          <Spotlight.Title className="dialog-title" {...play('Title')}>
            Search pages
          </Spotlight.Title>
          <Spotlight.Description className="muted" {...play('Description')}>
            Results come from a server, so they arrive a moment after you stop typing.
          </Spotlight.Description>
          <label className="field">
            <span className="select-label">Search pages</span>
            <Spotlight.Input className="input" placeholder="Type a page name" {...play('Input')} />
          </label>
          <div className="spotlight-searching" role="status">
            {searching ? 'Searching…' : ''}
          </div>
          <Spotlight.Empty {...play('Empty')}>
            <div className="combobox-empty">{searching ? '' : 'No pages match your search.'}</div>
          </Spotlight.Empty>
          <Spotlight.List className="select-list" {...play('List')}>
            <Spotlight.Collection {...play('Collection')}>
              {(page: string) => (
                <Spotlight.Item
                  key={page}
                  value={page}
                  className="select-item plain"
                  onClick={() => setOpenedPage(page)}
                  {...play('Item')}
                >
                  {page}
                </Spotlight.Item>
              )}
            </Spotlight.Collection>
          </Spotlight.List>
          <Spotlight.Status delay={600} {...play('Status')}>
            <div className="combobox-status">{countText(results.length)}</div>
          </Spotlight.Status>
          <div className="actions">
            <Spotlight.Close className="button" {...play('Close')}>
              Close
            </Spotlight.Close>
          </div>
        </Spotlight.Popup>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}

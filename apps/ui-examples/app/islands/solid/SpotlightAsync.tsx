import { createSignal } from 'solid-js'
import { Spotlight } from '@hamur/ui-solid/spotlight'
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
  const [query, setQuery] = createSignal('')
  const [results, setResults] = createSignal<string[]>(pages)
  const [searching, setSearching] = createSignal(false)
  const [openedPage, setOpenedPage] = createSignal<string | null>(null)
  let pending: AbortController | null = null

  const search = (next: string) => {
    setQuery(next)
    pending?.abort()
    const needle = next.trim().toLowerCase()
    if (!needle) {
      setResults(pages)
      setSearching(false)
      return
    }
    const controller = new AbortController()
    pending = controller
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
      filteredItems={results()}
      filter={null}
      value={query()}
      {...play('Root', { onValueChange: search })}
    >
      <div class="stack">
        <div class="row">
          <Spotlight.Trigger class="button" {...play('Trigger')}>
            Search pages
          </Spotlight.Trigger>
        </div>
        <p class="muted">Opened: {openedPage() ?? 'none'}</p>
      </div>

      <Spotlight.Portal {...play('Portal')}>
        <Spotlight.Backdrop class="backdrop" {...play('Backdrop')} />
        <Spotlight.Popup class="dialog" {...play('Popup')}>
          <Spotlight.Title class="dialog-title" {...play('Title')}>
            Search pages
          </Spotlight.Title>
          <Spotlight.Description class="muted" {...play('Description')}>
            Results come from a server, so they arrive a moment after you stop typing.
          </Spotlight.Description>
          <label class="field">
            <span class="select-label">Search pages</span>
            <Spotlight.Input class="input" placeholder="Type a page name" {...play('Input')} />
          </label>
          <div class="spotlight-searching" role="status">
            {searching() ? 'Searching…' : ''}
          </div>
          <Spotlight.Empty {...play('Empty')}>
            <div class="combobox-empty">{searching() ? '' : 'No pages match your search.'}</div>
          </Spotlight.Empty>
          <Spotlight.List class="select-list" {...play('List')}>
            <Spotlight.Collection {...play('Collection')}>
              {(page: string) => (
                <Spotlight.Item
                  value={page}
                  class="select-item plain"
                  onClick={() => setOpenedPage(page)}
                  {...play('Item')}
                >
                  {page}
                </Spotlight.Item>
              )}
            </Spotlight.Collection>
          </Spotlight.List>
          <Spotlight.Status delay={600} {...play('Status')}>
            <div class="combobox-status">{countText(results().length)}</div>
          </Spotlight.Status>
          <div class="actions">
            <Spotlight.Close class="button" {...play('Close')}>
              Close
            </Spotlight.Close>
          </div>
        </Spotlight.Popup>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}

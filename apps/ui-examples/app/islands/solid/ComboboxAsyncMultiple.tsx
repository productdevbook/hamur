import { createMemo, createSignal, For, Show } from 'solid-js'
import { Combobox } from '@hamur/ui-solid/combobox'
import { play } from './_play'

interface DirectoryUser {
  id: string
  name: string
  username: string
  email: string
  title: string
}

export default function ComboboxAsyncMultipleExample() {
  const [searchResults, setSearchResults] = createSignal<DirectoryUser[]>([])
  const [selectedValues, setSelectedValues] = createSignal<DirectoryUser[]>([])
  const [searchValue, setSearchValue] = createSignal('')
  const [error, setError] = createSignal<string | null>(null)
  const [blockStartStatus, setBlockStartStatus] = createSignal(false)
  const [isPending, setIsPending] = createSignal(false)

  const { contains } = Combobox.useFilter()

  let abortController: AbortController | null = null

  const trimmedSearchValue = () => searchValue().trim()

  // The selected people stay items so their chips keep a label.
  const items = createMemo(() => {
    const results = searchResults()
    const merged = [...results]
    selectedValues().forEach((user) => {
      if (!results.some((result) => result.id === user.id)) {
        merged.push(user)
      }
    })
    return merged
  })

  const status = () => {
    if (isPending()) return 'pending'
    if (error()) return error()
    if (trimmedSearchValue() === '' && !blockStartStatus()) {
      return selectedValues().length > 0 ? null : 'Start typing to search people…'
    }
    if (searchResults().length === 0 && !blockStartStatus()) {
      return `No matches for "${trimmedSearchValue()}".`
    }
    return null
  }

  const emptyMessage = () =>
    trimmedSearchValue() === '' || isPending() || searchResults().length > 0 || error()
      ? null
      : 'Try a different search term.'

  return (
    <Combobox.Root
      items={items()}
      itemToStringLabel={(user: DirectoryUser) => user.name}
      isItemEqualToValue={(item: DirectoryUser, value: DirectoryUser) => item.id === value.id}
      multiple
      filter={null}
      onOpenChangeComplete={(open: boolean) => {
        if (!open) {
          setSearchResults(selectedValues())
          setBlockStartStatus(false)
        }
      }}
      onValueChange={(next: DirectoryUser[]) => {
        setSelectedValues(next)
        setSearchValue('')
        setError(null)
        if (next.length === 0) {
          setSearchResults([])
          setBlockStartStatus(false)
        } else {
          setBlockStartStatus(true)
        }
      }}
      onInputValueChange={async (next: string, { reason }: { reason: string }) => {
        setSearchValue(next)

        const controller = new AbortController()
        abortController?.abort()
        abortController = controller

        if (next === '') {
          setSearchResults(selectedValues())
          setError(null)
          setBlockStartStatus(false)
          setIsPending(false)
          return
        }

        if (reason === 'item-press') {
          return
        }

        setIsPending(true)
        setError(null)
        const result = await searchUsers(next, contains)
        if (controller.signal.aborted) {
          return
        }
        setSearchResults(result.users)
        setError(result.error)
        setIsPending(false)
      }}
      {...play('Root')}
    >
      <div class="field">
        <label class="select-label" for="combobox-async-multiple">
          Assign reviewers
        </label>
        <Combobox.InputGroup class="combobox combobox-chips-group" {...play('InputGroup')}>
          <Combobox.Value {...play('Value')}>
            {(value: DirectoryUser[]) => (
              <Combobox.Chips
                class="combobox-chips"
                aria-label={value.length > 0 ? 'Selected reviewers' : undefined}
                {...play('Chips')}
              >
                <For each={value}>
                  {(user) => (
                    <Combobox.Chip
                      class="combobox-chip"
                      aria-label={user.name}
                      aria-description="Press Backspace or Delete to remove"
                      {...play('Chip')}
                    >
                      {user.name}
                      <Combobox.ChipRemove
                        class="combobox-chip-remove"
                        aria-label={`Remove ${user.name}`}
                        {...play('ChipRemove')}
                      >
                        ×
                      </Combobox.ChipRemove>
                    </Combobox.Chip>
                  )}
                </For>
                <Combobox.Input
                  id="combobox-async-multiple"
                  class="combobox-input"
                  placeholder={value.length > 0 ? '' : 'e.g. Michael'}
                  aria-description={
                    value.length > 0
                      ? `${value.length} selected. From the start of the input, press Left Arrow to focus the selected items`
                      : undefined
                  }
                  {...play('Input')}
                />
              </Combobox.Chips>
            )}
          </Combobox.Value>
        </Combobox.InputGroup>
      </div>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner class="select-positioner" sideOffset={4} {...play('Positioner')}>
          <Combobox.Popup
            class="select-popup combobox-popup"
            aria-busy={isPending() || undefined}
            {...play('Popup')}
          >
            <Combobox.Status {...play('Status')}>
              <Show when={status()}>
                <div class="combobox-status">
                  <Show when={status() === 'pending'} fallback={status()}>
                    <span class="combobox-spinner" aria-hidden="true" />
                    Searching…
                  </Show>
                </div>
              </Show>
            </Combobox.Status>
            <Combobox.Empty {...play('Empty')}>
              <Show when={emptyMessage()}>
                <div class="combobox-empty">{emptyMessage()}</div>
              </Show>
            </Combobox.Empty>
            <Combobox.List class="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(user: DirectoryUser) => (
                  <Combobox.Item value={user} class="select-item" {...play('Item')}>
                    <Combobox.ItemIndicator
                      class="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span class="select-item-text combobox-person">
                      <span>{user.name}</span>
                      <span class="combobox-person-detail">{user.email}</span>
                      <span class="combobox-person-detail">
                        <span>@{user.username}</span>
                        <span>{user.title}</span>
                      </span>
                    </span>
                  </Combobox.Item>
                )}
              </Combobox.Collection>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

async function searchUsers(
  query: string,
  filter: (item: string, query: string) => boolean,
): Promise<{ users: DirectoryUser[]; error: string | null }> {
  // A pretend network delay.
  await new Promise((resolve) => {
    setTimeout(resolve, Math.random() * 500 + 100)
  })
  // A pretend network error, 1% of the time or for this query.
  if (Math.random() < 0.01 || query === 'will_error') {
    return { users: [], error: 'Failed to fetch people. Please try again.' }
  }
  const users = allUsers.filter(
    (user) =>
      filter(user.name, query) ||
      filter(user.username, query) ||
      filter(user.email, query) ||
      filter(user.title, query),
  )
  return { users, error: null }
}

const allUsers: DirectoryUser[] = [
  {
    id: 'leslie-alexander',
    name: 'Leslie Alexander',
    username: 'leslie',
    email: 'leslie.alexander@example.com',
    title: 'Product Manager',
  },
  {
    id: 'kathryn-murphy',
    name: 'Kathryn Murphy',
    username: 'kathryn',
    email: 'kathryn.murphy@example.com',
    title: 'Marketing Lead',
  },
  {
    id: 'courtney-henry',
    name: 'Courtney Henry',
    username: 'courtney',
    email: 'courtney.henry@example.com',
    title: 'Design Systems',
  },
  {
    id: 'michael-foster',
    name: 'Michael Foster',
    username: 'michael',
    email: 'michael.foster@example.com',
    title: 'Engineering Manager',
  },
  {
    id: 'lindsay-walton',
    name: 'Lindsay Walton',
    username: 'lindsay',
    email: 'lindsay.walton@example.com',
    title: 'Product Designer',
  },
  {
    id: 'tom-cook',
    name: 'Tom Cook',
    username: 'tom',
    email: 'tom.cook@example.com',
    title: 'Frontend Engineer',
  },
  {
    id: 'whitney-francis',
    name: 'Whitney Francis',
    username: 'whitney',
    email: 'whitney.francis@example.com',
    title: 'Customer Success',
  },
  {
    id: 'jacob-jones',
    name: 'Jacob Jones',
    username: 'jacob',
    email: 'jacob.jones@example.com',
    title: 'Security Engineer',
  },
  {
    id: 'arlene-mccoy',
    name: 'Arlene McCoy',
    username: 'arlene',
    email: 'arlene.mccoy@example.com',
    title: 'Data Analyst',
  },
  {
    id: 'marvin-mckinney',
    name: 'Marvin McKinney',
    username: 'marvin',
    email: 'marvin.mckinney@example.com',
    title: 'QA Specialist',
  },
  {
    id: 'eleanor-pena',
    name: 'Eleanor Pena',
    username: 'eleanor',
    email: 'eleanor.pena@example.com',
    title: 'Operations',
  },
  {
    id: 'jerome-bell',
    name: 'Jerome Bell',
    username: 'jerome',
    email: 'jerome.bell@example.com',
    title: 'DevOps Engineer',
  },
]

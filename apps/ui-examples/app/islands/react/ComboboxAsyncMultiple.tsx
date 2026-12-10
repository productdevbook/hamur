import * as React from 'react'
import { Combobox } from '@hamur/ui-react/combobox'
import { play } from './_play'

interface DirectoryUser {
  id: string
  name: string
  username: string
  email: string
  title: string
}

export default function ComboboxAsyncMultipleExample() {
  const [searchResults, setSearchResults] = React.useState<DirectoryUser[]>([])
  const [selectedValues, setSelectedValues] = React.useState<DirectoryUser[]>([])
  const [searchValue, setSearchValue] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [blockStartStatus, setBlockStartStatus] = React.useState(false)

  const [isPending, startTransition] = React.useTransition()

  const { contains } = Combobox.useFilter()

  const abortControllerRef = React.useRef<AbortController | null>(null)
  const selectedValuesRef = React.useRef<DirectoryUser[]>([])

  const trimmedSearchValue = searchValue.trim()

  // The selected people stay items so their chips keep a label.
  const items = React.useMemo(() => {
    if (selectedValues.length === 0) {
      return searchResults
    }
    const merged = [...searchResults]
    selectedValues.forEach((user) => {
      if (!searchResults.some((result) => result.id === user.id)) {
        merged.push(user)
      }
    })
    return merged
  }, [searchResults, selectedValues])

  function getStatus() {
    if (isPending) {
      return (
        <React.Fragment>
          <span className="combobox-spinner" aria-hidden />
          Searching…
        </React.Fragment>
      )
    }
    if (error) {
      return error
    }
    if (trimmedSearchValue === '' && !blockStartStatus) {
      return selectedValues.length > 0 ? null : 'Start typing to search people…'
    }
    if (searchResults.length === 0 && !blockStartStatus) {
      return `No matches for "${trimmedSearchValue}".`
    }
    return null
  }

  function getEmptyMessage() {
    if (trimmedSearchValue === '' || isPending || searchResults.length > 0 || error) {
      return null
    }
    return 'Try a different search term.'
  }

  const status = getStatus()
  const emptyMessage = getEmptyMessage()

  return (
    <Combobox.Root
      items={items}
      itemToStringLabel={(user: DirectoryUser) => user.name}
      isItemEqualToValue={(item: DirectoryUser, value: DirectoryUser) => item.id === value.id}
      multiple
      filter={null}
      onOpenChangeComplete={(open) => {
        if (!open) {
          setSearchResults(selectedValuesRef.current)
          setBlockStartStatus(false)
        }
      }}
      onValueChange={(nextSelectedValues: DirectoryUser[]) => {
        selectedValuesRef.current = nextSelectedValues
        setSelectedValues(nextSelectedValues)
        setSearchValue('')
        setError(null)
        if (nextSelectedValues.length === 0) {
          setSearchResults([])
          setBlockStartStatus(false)
        } else {
          setBlockStartStatus(true)
        }
      }}
      onInputValueChange={(nextSearchValue, { reason }) => {
        setSearchValue(nextSearchValue)

        const controller = new AbortController()
        abortControllerRef.current?.abort()
        abortControllerRef.current = controller

        if (nextSearchValue === '') {
          setSearchResults(selectedValuesRef.current)
          setError(null)
          setBlockStartStatus(false)
          return
        }

        if (reason === 'item-press') {
          return
        }

        startTransition(async () => {
          setError(null)
          const result = await searchUsers(nextSearchValue, contains)
          if (controller.signal.aborted) {
            return
          }
          startTransition(() => {
            setSearchResults(result.users)
            setError(result.error)
          })
        })
      }}
      {...play('Root')}
    >
      <div className="field">
        <label className="select-label" htmlFor="combobox-async-multiple">
          Assign reviewers
        </label>
        <Combobox.InputGroup className="combobox combobox-chips-group" {...play('InputGroup')}>
          <Combobox.Value {...play('Value')}>
            {(value: DirectoryUser[]) => (
              <Combobox.Chips
                className="combobox-chips"
                aria-label={value.length > 0 ? 'Selected reviewers' : undefined}
                {...play('Chips')}
              >
                {value.map((user) => (
                  <Combobox.Chip
                    key={user.id}
                    className="combobox-chip"
                    aria-label={user.name}
                    aria-description="Press Backspace or Delete to remove"
                    {...play('Chip')}
                  >
                    {user.name}
                    <Combobox.ChipRemove
                      className="combobox-chip-remove"
                      aria-label={`Remove ${user.name}`}
                      {...play('ChipRemove')}
                    >
                      ×
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))}
                <Combobox.Input
                  id="combobox-async-multiple"
                  className="combobox-input"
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
        <Combobox.Positioner className="select-positioner" sideOffset={4} {...play('Positioner')}>
          <Combobox.Popup
            className="select-popup combobox-popup"
            aria-busy={isPending || undefined}
            {...play('Popup')}
          >
            <Combobox.Status {...play('Status')}>
              {status ? <div className="combobox-status">{status}</div> : null}
            </Combobox.Status>
            <Combobox.Empty {...play('Empty')}>
              {emptyMessage ? <div className="combobox-empty">{emptyMessage}</div> : null}
            </Combobox.Empty>
            <Combobox.List className="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(user: DirectoryUser) => (
                  <Combobox.Item
                    key={user.id}
                    value={user}
                    className="select-item"
                    {...play('Item')}
                  >
                    <Combobox.ItemIndicator
                      className="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span className="select-item-text combobox-person">
                      <span>{user.name}</span>
                      <span className="combobox-person-detail">{user.email}</span>
                      <span className="combobox-person-detail">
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

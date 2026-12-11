<script lang="ts">
  import { Combobox } from '@hamur/ui-svelte/combobox'
  import { play } from './_play'

  interface DirectoryUser {
    id: string
    name: string
    username: string
    email: string
    title: string
  }

  let searchResults = $state<DirectoryUser[]>([])
  let selectedValue = $state<DirectoryUser | null>(null)
  let searchValue = $state('')
  let error = $state<string | null>(null)
  let isPending = $state(false)

  const { contains } = Combobox.useFilter()

  let abortController: AbortController | null = null

  const trimmedSearchValue = $derived(searchValue.trim())

  // The selected person stays an item so the input can show it.
  const items = $derived.by(() => {
    const selected = selectedValue
    if (!selected || searchResults.some((user) => user.id === selected.id)) {
      return searchResults
    }
    return [...searchResults, selected]
  })

  const status = $derived.by(() => {
    if (isPending) return 'pending'
    if (error) return error
    if (trimmedSearchValue === '') {
      return selectedValue ? null : 'Start typing to search people…'
    }
    if (searchResults.length === 0) {
      return `No matches for "${trimmedSearchValue}".`
    }
    return null
  })

  const emptyMessage = $derived(
    trimmedSearchValue === '' || isPending || searchResults.length > 0 || error
      ? null
      : 'Try a different search term.',
  )

  function onOpenChangeComplete(open: boolean) {
    if (!open && selectedValue) {
      searchResults = [selectedValue]
    }
  }

  function onValueChange(next: DirectoryUser | null) {
    selectedValue = next
    searchValue = ''
    error = null
  }

  async function onInputValueChange(next: string, { reason }: { reason: string }) {
    searchValue = next

    const controller = new AbortController()
    abortController?.abort()
    abortController = controller

    if (next === '') {
      searchResults = []
      error = null
      isPending = false
      return
    }

    if (reason === 'item-press') {
      return
    }

    isPending = true
    error = null
    const result = await searchUsers(next, contains)
    if (controller.signal.aborted) {
      return
    }
    searchResults = result.users
    error = result.error
    isPending = false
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
</script>

<Combobox.Root
  {items}
  itemToStringLabel={(user: DirectoryUser) => user.name}
  isItemEqualToValue={(item: DirectoryUser, value: DirectoryUser) => item.id === value.id}
  filter={null}
  {onOpenChangeComplete}
  {onValueChange}
  {onInputValueChange}
  {...play('Root')}
>
  <div class="field">
    <label class="select-label" for="combobox-async-single">Assign reviewer</label>
    <Combobox.InputGroup class="combobox" {...play('InputGroup')}>
      <Combobox.Input id="combobox-async-single" class="combobox-input" placeholder="e.g. Michael" {...play('Input')} />
      <Combobox.Clear class="combobox-button" aria-label="Clear selection" {...play('Clear')}>×</Combobox.Clear>
      <Combobox.Trigger class="combobox-button" aria-label="Open popup" {...play('Trigger')}>
        <Combobox.Icon class="select-icon" {...play('Icon')} />
      </Combobox.Trigger>
    </Combobox.InputGroup>
  </div>
  <Combobox.Portal {...play('Portal')}>
    <Combobox.Positioner class="select-positioner" sideOffset={4} {...play('Positioner')}>
      <Combobox.Popup class="select-popup combobox-popup" aria-busy={isPending || undefined} {...play('Popup')}>
        <Combobox.Status {...play('Status')}>
          {#if status}
            <div class="combobox-status">
              {#if status === 'pending'}
                <span class="combobox-spinner" aria-hidden="true"></span>
                Searching…
              {:else}
                {status}
              {/if}
            </div>
          {/if}
        </Combobox.Status>
        <Combobox.Empty {...play('Empty')}>
          {#if emptyMessage}
            <div class="combobox-empty">{emptyMessage}</div>
          {/if}
        </Combobox.Empty>
        <Combobox.List class="select-list" {...play('List')}>
          <Combobox.Collection {...play('Collection')}>
            {#snippet children(user: DirectoryUser)}
              <Combobox.Item value={user} class="select-item" {...play('Item')}>
                <Combobox.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>✓</Combobox.ItemIndicator>
                <span class="select-item-text combobox-person">
                  <span>{user.name}</span>
                  <span class="combobox-person-detail">{user.email}</span>
                  <span class="combobox-person-detail">
                    <span>@{user.username}</span>
                    <span>{user.title}</span>
                  </span>
                </span>
              </Combobox.Item>
            {/snippet}
          </Combobox.Collection>
        </Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
</Combobox.Root>

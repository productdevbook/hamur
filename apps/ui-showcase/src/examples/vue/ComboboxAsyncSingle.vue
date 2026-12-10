<script setup lang="ts">
import { computed, ref } from 'vue'
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from '../play'

interface DirectoryUser {
  id: string
  name: string
  username: string
  email: string
  title: string
}

const searchResults = ref<DirectoryUser[]>([])
const selectedValue = ref<DirectoryUser | null>(null)
const searchValue = ref('')
const error = ref<string | null>(null)
const isPending = ref(false)

const { contains } = Combobox.useFilter()

let abortController: AbortController | null = null

const trimmedSearchValue = computed(() => searchValue.value.trim())

// The selected person stays an item so the input can show it.
const items = computed(() => {
  const selected = selectedValue.value
  if (!selected || searchResults.value.some((user) => user.id === selected.id)) {
    return searchResults.value
  }
  return [...searchResults.value, selected]
})

const status = computed(() => {
  if (isPending.value) return 'pending'
  if (error.value) return error.value
  if (trimmedSearchValue.value === '') {
    return selectedValue.value ? null : 'Start typing to search people…'
  }
  if (searchResults.value.length === 0) {
    return `No matches for "${trimmedSearchValue.value}".`
  }
  return null
})

const emptyMessage = computed(() => {
  if (
    trimmedSearchValue.value === '' ||
    isPending.value ||
    searchResults.value.length > 0 ||
    error.value
  ) {
    return null
  }
  return 'Try a different search term.'
})

const itemToStringLabel = (user: DirectoryUser) => user.name
const isItemEqualToValue = (item: DirectoryUser, value: DirectoryUser) => item.id === value.id

function onOpenChangeComplete(open: boolean) {
  if (!open && selectedValue.value) {
    searchResults.value = [selectedValue.value]
  }
}

function onValueChange(next: DirectoryUser | null) {
  selectedValue.value = next
  searchValue.value = ''
  error.value = null
}

async function onInputValueChange(next: string, { reason }: { reason: string }) {
  searchValue.value = next

  const controller = new AbortController()
  abortController?.abort()
  abortController = controller

  if (next === '') {
    searchResults.value = []
    error.value = null
    isPending.value = false
    return
  }

  if (reason === 'item-press') {
    return
  }

  isPending.value = true
  error.value = null
  const result = await searchUsers(next, contains)
  if (controller.signal.aborted) {
    return
  }
  searchResults.value = result.users
  error.value = result.error
  isPending.value = false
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

<template>
  <Combobox.Root
    :items="items"
    :item-to-string-label="itemToStringLabel"
    :is-item-equal-to-value="isItemEqualToValue"
    :filter="null"
    @open-change-complete="onOpenChangeComplete"
    @value-change="onValueChange"
    @input-value-change="onInputValueChange"
    v-bind="play('Root')"
  >
    <div class="field">
      <label class="select-label" for="combobox-async-single">Assign reviewer</label>
      <Combobox.InputGroup class="combobox" v-bind="play('InputGroup')">
        <Combobox.Input
          id="combobox-async-single"
          class="combobox-input"
          placeholder="e.g. Michael"
          v-bind="play('Input')"
        />
        <Combobox.Clear class="combobox-button" aria-label="Clear selection" v-bind="play('Clear')"
          >×</Combobox.Clear
        >
        <Combobox.Trigger class="combobox-button" aria-label="Open popup" v-bind="play('Trigger')">
          <Combobox.Icon class="select-icon" v-bind="play('Icon')" />
        </Combobox.Trigger>
      </Combobox.InputGroup>
    </div>
    <Combobox.Portal v-bind="play('Portal')">
      <Combobox.Positioner class="select-positioner" :side-offset="4" v-bind="play('Positioner')">
        <Combobox.Popup
          class="select-popup combobox-popup"
          :aria-busy="isPending || undefined"
          v-bind="play('Popup')"
        >
          <Combobox.Status v-bind="play('Status')">
            <div v-if="status" class="combobox-status">
              <template v-if="status === 'pending'">
                <span class="combobox-spinner" aria-hidden="true" />
                Searching…
              </template>
              <template v-else>{{ status }}</template>
            </div>
          </Combobox.Status>
          <Combobox.Empty v-bind="play('Empty')">
            <div v-if="emptyMessage" class="combobox-empty">{{ emptyMessage }}</div>
          </Combobox.Empty>
          <Combobox.List class="select-list" v-bind="play('List')">
            <Combobox.Collection v-slot="user: DirectoryUser" v-bind="play('Collection')">
              <Combobox.Item :key="user.id" :value="user" class="select-item" v-bind="play('Item')">
                <Combobox.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                  >✓</Combobox.ItemIndicator
                >
                <span class="select-item-text combobox-person">
                  <span>{{ user.name }}</span>
                  <span class="combobox-person-detail">{{ user.email }}</span>
                  <span class="combobox-person-detail">
                    <span>@{{ user.username }}</span>
                    <span>{{ user.title }}</span>
                  </span>
                </span>
              </Combobox.Item>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>

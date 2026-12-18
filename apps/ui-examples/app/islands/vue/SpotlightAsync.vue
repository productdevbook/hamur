<script setup lang="ts">
import { ref } from 'vue'
import { Spotlight } from '@hamur/ui-vue/spotlight'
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

const query = ref('')
const results = ref<string[]>(pages)
const searching = ref(false)
const openedPage = ref<string | null>(null)
let pending: AbortController | null = null

function search(next: string) {
  query.value = next
  pending?.abort()
  const needle = next.trim().toLowerCase()
  if (!needle) {
    results.value = pages
    searching.value = false
    return
  }
  const controller = new AbortController()
  pending = controller
  searching.value = true
  searchPages(needle, controller.signal).then(
    (found) => {
      results.value = found
      searching.value = false
    },
    () => {},
  )
}
</script>

<template>
  <Spotlight.Root
    :items="pages"
    :filtered-items="results"
    :filter="null"
    :value="query"
    v-bind="play('Root')"
    @value-change="search"
  >
    <div class="stack">
      <div class="row">
        <Spotlight.Trigger class="button" v-bind="play('Trigger')">Search pages</Spotlight.Trigger>
      </div>
      <p class="muted">Opened: {{ openedPage ?? 'none' }}</p>
    </div>

    <Spotlight.Portal v-bind="play('Portal')">
      <Spotlight.Backdrop class="backdrop" v-bind="play('Backdrop')" />
      <Spotlight.Popup class="dialog" v-bind="play('Popup')">
        <Spotlight.Title class="dialog-title" v-bind="play('Title')">Search pages</Spotlight.Title>
        <Spotlight.Description class="muted" v-bind="play('Description')">
          Results come from a server, so they arrive a moment after you stop typing.
        </Spotlight.Description>
        <label class="field">
          <span class="select-label">Search pages</span>
          <Spotlight.Input class="input" placeholder="Type a page name" v-bind="play('Input')" />
        </label>
        <div class="spotlight-searching" role="status">{{ searching ? 'Searching…' : '' }}</div>
        <Spotlight.Empty v-bind="play('Empty')">
          <div class="combobox-empty">{{ searching ? '' : 'No pages match your search.' }}</div>
        </Spotlight.Empty>
        <Spotlight.List class="select-list" v-bind="play('List')">
          <Spotlight.Collection v-slot="page: string" v-bind="play('Collection')">
            <Spotlight.Item
              :key="page"
              :value="page"
              class="select-item plain"
              v-bind="play('Item')"
              @click="openedPage = page"
            >
              {{ page }}
            </Spotlight.Item>
          </Spotlight.Collection>
        </Spotlight.List>
        <Spotlight.Status :delay="600" v-bind="play('Status')">
          <div class="combobox-status">{{ countText(results.length) }}</div>
        </Spotlight.Status>
        <div class="actions">
          <Spotlight.Close class="button" v-bind="play('Close')">Close</Spotlight.Close>
        </div>
      </Spotlight.Popup>
    </Spotlight.Portal>
  </Spotlight.Root>
</template>

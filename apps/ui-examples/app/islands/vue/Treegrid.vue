<script setup lang="ts">
import { computed, ref } from 'vue'
import { Treegrid } from '@hamur/ui-vue/treegrid'
import { play } from './_play'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[] | null
}

const entries: Record<string, Entry> = {
  src: { name: 'src', size: '--', modified: 'Nov 28', children: ['components', 'index'] },
  components: {
    name: 'components',
    size: '--',
    modified: 'Nov 24',
    children: ['button', 'dialog'],
  },
  button: { name: 'Button.tsx', size: '4.2 KB', modified: 'Nov 24' },
  dialog: { name: 'Dialog.tsx', size: '9.8 KB', modified: 'Nov 21' },
  index: { name: 'index.ts', size: '1.1 KB', modified: 'Nov 28' },
  public: { name: 'public', size: '--', modified: 'Nov 12', children: ['favicon'] },
  favicon: { name: 'favicon.svg', size: '1.9 KB', modified: 'Nov 12' },
  docs: { name: 'docs', size: '--', modified: 'Nov 30', children: null },
  guide: { name: 'guide.md', size: '12 KB', modified: 'Nov 30' },
  api: { name: 'api.md', size: '31 KB', modified: 'Nov 29' },
  package: { name: 'package.json', size: '1.4 KB', modified: 'Nov 27' },
  readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
}

const top = ['src', 'public', 'docs', 'package', 'readme']

// What the server holds: Docs is not loaded until it opens.
const server: Record<string, string[]> = { docs: ['guide', 'api'] }

function fetchChildren(item: string, signal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[item]), 600)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

const value = ref<string[]>(['button'])
const loaded = ref<Record<string, string[]>>({})
const getItemChildren = computed(
  () => (item: string) => loaded.value[item] ?? entries[item].children,
)
const itemToStringLabel = (item: string) => entries[item].name
async function loadChildren(item: string, { signal }: { signal: AbortSignal }) {
  const children = await fetchChildren(item, signal)
  loaded.value = { ...loaded.value, [item]: children }
  return children
}
</script>

<template>
  <div class="stack">
    <Treegrid.Root
      v-model:value="value"
      class="treegrid"
      :items="top"
      :get-item-children="getItemChildren"
      :item-to-string-label="itemToStringLabel"
      :load-children="loadChildren"
      :default-expanded="['src', 'components']"
      selectable
      multiple
      cascade
      v-bind="play('Root')"
    >
      <Treegrid.Caption class="treegrid-caption" v-bind="play('Caption')">
        Project files
      </Treegrid.Caption>
      <Treegrid.Header v-bind="play('Header')">
        <Treegrid.Row v-bind="play('Row')">
          <Treegrid.ColumnHeader class="treegrid-head" v-bind="play('ColumnHeader')">
            <span class="treegrid-name">
              <Treegrid.SelectAllCheckbox
                class="treegrid-checkbox"
                v-bind="play('SelectAllCheckbox')"
              >
                <Treegrid.CheckboxIndicator
                  class="treegrid-check"
                  v-bind="play('CheckboxIndicator')"
                >
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                    <path class="treegrid-check-dash" d="M4 8h8" />
                  </svg>
                </Treegrid.CheckboxIndicator>
              </Treegrid.SelectAllCheckbox>
              Name
            </span>
          </Treegrid.ColumnHeader>
          <Treegrid.ColumnHeader class="treegrid-head treegrid-number" v-bind="play('ColumnHeader')"
            >Size</Treegrid.ColumnHeader
          >
          <Treegrid.ColumnHeader class="treegrid-head" v-bind="play('ColumnHeader')"
            >Modified</Treegrid.ColumnHeader
          >
        </Treegrid.Row>
      </Treegrid.Header>
      <Treegrid.Body v-slot="{ rows }" v-bind="play('Body')">
        <Treegrid.Row
          v-for="row in rows"
          :key="row.value"
          :row="row"
          class="treegrid-row"
          v-bind="play('Row')"
        >
          <Treegrid.RowHeader class="treegrid-cell" v-bind="play('RowHeader')">
            <span class="treegrid-name">
              <Treegrid.RowToggle keep-mounted class="treegrid-toggle" v-bind="play('RowToggle')">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </Treegrid.RowToggle>
              <Treegrid.RowCheckbox class="treegrid-checkbox" v-bind="play('RowCheckbox')">
                <Treegrid.CheckboxIndicator
                  class="treegrid-check"
                  v-bind="play('CheckboxIndicator')"
                >
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                    <path class="treegrid-check-dash" d="M4 8h8" />
                  </svg>
                </Treegrid.CheckboxIndicator>
              </Treegrid.RowCheckbox>
              {{ entries[row.value].name }}
            </span>
          </Treegrid.RowHeader>
          <Treegrid.Cell class="treegrid-cell treegrid-number" v-bind="play('Cell')">{{
            entries[row.value].size
          }}</Treegrid.Cell>
          <Treegrid.Cell class="treegrid-cell" v-bind="play('Cell')">{{
            entries[row.value].modified
          }}</Treegrid.Cell>
        </Treegrid.Row>
      </Treegrid.Body>
    </Treegrid.Root>
    <p class="muted">Selected: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>

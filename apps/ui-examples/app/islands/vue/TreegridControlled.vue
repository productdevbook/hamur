<script setup lang="ts">
import { ref } from 'vue'
import { Treegrid } from '@hamur/ui-vue/treegrid'
import { play } from './_play'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[]
}

const entries: Record<string, Entry> = {
  app: { name: 'app', size: '--', modified: 'Dec 2', children: ['routes', 'layout'] },
  routes: { name: 'routes', size: '--', modified: 'Dec 1', children: ['home', 'about'] },
  home: { name: 'home.tsx', size: '3.1 KB', modified: 'Dec 1' },
  about: { name: 'about.tsx', size: '1.8 KB', modified: 'Nov 29' },
  layout: { name: 'layout.tsx', size: '2.4 KB', modified: 'Dec 2' },
  content: { name: 'content', size: '--', modified: 'Nov 30', children: ['intro'] },
  intro: { name: 'intro.md', size: '5.2 KB', modified: 'Nov 30' },
  readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
}

const top = ['app', 'content', 'readme']
const folders = ['app', 'routes', 'content']

const getItemChildren = (item: string) => entries[item].children
const itemToStringLabel = (item: string) => entries[item].name

const expanded = ref<string[]>(['app'])
</script>

<template>
  <div class="stack">
    <div class="row">
      <button type="button" class="button" @click="expanded = [...folders]">Expand all</button>
      <button type="button" class="button" @click="expanded = []">Collapse all</button>
    </div>
    <Treegrid.Root
      v-model:expanded="expanded"
      class="treegrid"
      :items="top"
      :get-item-children="getItemChildren"
      :item-to-string-label="itemToStringLabel"
      v-bind="play('Root')"
    >
      <Treegrid.Caption class="treegrid-caption" v-bind="play('Caption')">
        Source files
      </Treegrid.Caption>
      <Treegrid.Header v-bind="play('Header')">
        <Treegrid.Row v-bind="play('Row')">
          <Treegrid.ColumnHeader class="treegrid-head" v-bind="play('ColumnHeader')"
            >Name</Treegrid.ColumnHeader
          >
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
    <p class="muted">Open folders: {{ expanded.length }} of {{ folders.length }}</p>
  </div>
</template>

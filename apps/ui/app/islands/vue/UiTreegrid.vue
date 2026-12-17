<script setup lang="ts">
import {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridColumnHeader,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
} from '@hamur/ui/vue/treegrid'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[]
}

const entries: Record<string, Entry> = {
  src: { name: 'src', size: '--', modified: 'Nov 28', children: ['components', 'index'] },
  components: {
    name: 'components',
    size: '--',
    modified: 'Nov 24',
    children: ['button', 'dialog'],
  },
  button: { name: 'button.tsx', size: '4.2 KB', modified: 'Nov 24' },
  dialog: { name: 'dialog.tsx', size: '9.8 KB', modified: 'Nov 21' },
  index: { name: 'index.ts', size: '1.1 KB', modified: 'Nov 28' },
  public: { name: 'public', size: '--', modified: 'Nov 12', children: ['favicon'] },
  favicon: { name: 'favicon.svg', size: '1.9 KB', modified: 'Nov 12' },
  package: { name: 'package.json', size: '1.4 KB', modified: 'Nov 27' },
  readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
}

const top = ['src', 'public', 'package', 'readme']

const getItemChildren = (item: string) => entries[item].children
const itemToStringLabel = (item: string) => entries[item].name
</script>

<!-- No shadcn Treegrid; the content follows the headless Treegrid's demo. -->
<template>
  <div class="w-full max-w-xl overflow-x-auto">
    <Treegrid
      :items="top"
      :get-item-children="getItemChildren"
      :item-to-string-label="itemToStringLabel"
      :default-expanded="['src', 'components']"
      :default-value="['button']"
      selectable
      multiple
      cascade
    >
      <TreegridCaption>Project files</TreegridCaption>
      <TreegridHeader>
        <TreegridRow>
          <TreegridColumnHeader>
            <span class="inline-flex items-center gap-1.5">
              <TreegridSelectAllCheckbox />
              Name
            </span>
          </TreegridColumnHeader>
          <TreegridColumnHeader class="text-end">Size</TreegridColumnHeader>
          <TreegridColumnHeader>Modified</TreegridColumnHeader>
        </TreegridRow>
      </TreegridHeader>
      <TreegridBody v-slot="{ rows }">
        <TreegridRow v-for="row in rows" :key="row.value" :row="row">
          <TreegridRowHeader>
            <span class="inline-flex items-center gap-1.5">
              <TreegridRowToggle keep-mounted />
              <TreegridRowCheckbox />
              {{ entries[row.value].name }}
            </span>
          </TreegridRowHeader>
          <TreegridCell class="text-end tabular-nums">{{ entries[row.value].size }}</TreegridCell>
          <TreegridCell>{{ entries[row.value].modified }}</TreegridCell>
        </TreegridRow>
      </TreegridBody>
    </Treegrid>
  </div>
</template>

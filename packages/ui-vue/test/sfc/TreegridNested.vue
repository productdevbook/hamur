<script setup lang="ts">
import { Treegrid } from '@hamur/ui-vue/treegrid'

const CHILDREN: Record<string, string[] | undefined> = {
  src: ['app', 'lib'],
  lib: ['util'],
}
const getItemChildren = (value: string) => CHILDREN[value]
</script>

<template>
  <Treegrid.Root
    :items="['src', 'docs']"
    :get-item-children="getItemChildren"
    :default-expanded="['src']"
    aria-label="Files"
  >
    <Treegrid.Body v-slot="{ rows }" data-testid="body">
      <Treegrid.Row
        v-for="(row, index) in rows"
        :key="row.value"
        :row="row"
        :data-testid="`row-${row.value}`"
        :data-index="index"
      >
        <Treegrid.RowHeader>
          <Treegrid.RowToggle :data-testid="`toggle-${row.value}`">&gt;</Treegrid.RowToggle>
          {{ row.value }}
        </Treegrid.RowHeader>
        <Treegrid.Cell>size</Treegrid.Cell>
      </Treegrid.Row>
      <Treegrid.Empty>
        <Treegrid.Cell :col-span="2">No files</Treegrid.Cell>
      </Treegrid.Empty>
    </Treegrid.Body>
  </Treegrid.Root>
</template>

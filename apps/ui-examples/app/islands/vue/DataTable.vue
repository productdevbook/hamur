<script setup lang="ts">
import { computed, ref } from 'vue'
import { DataTable, type DataTableSort } from '@hamur/ui-vue/data-table'
import { play } from './_play'

interface Member {
  value: string
  name: string
  role: string
  email: string
}

const members: Member[] = [
  { value: 'grace', name: 'Grace Hopper', role: 'Editor', email: 'grace@example.com' },
  { value: 'ada', name: 'Ada Lovelace', role: 'Admin', email: 'ada@example.com' },
  { value: 'katherine', name: 'Katherine Johnson', role: 'Viewer', email: 'katherine@example.com' },
  { value: 'alan', name: 'Alan Turing', role: 'Editor', email: 'alan@example.com' },
]

const sort = ref<DataTableSort>(null)

// The table holds the sort only; the app orders its rows.
const rows = computed(() => {
  const current = sort.value
  if (!current) {
    return members
  }
  const column = current.column as 'name' | 'role'
  const order = current.direction === 'ascending' ? 1 : -1
  return members.toSorted((a, b) => a[column].localeCompare(b[column]) * order)
})
</script>

<template>
  <DataTable.Root v-model:sort="sort" class="data-table" v-bind="play('Root')">
    <DataTable.Caption class="data-table-caption" v-bind="play('Caption')">
      Members
      <span class="sr-only"> (column headers with buttons are sortable)</span>
    </DataTable.Caption>
    <DataTable.Header v-bind="play('Header')">
      <DataTable.Row v-bind="play('Row')">
        <DataTable.ColumnHeader column="name" class="data-table-head" v-bind="play('ColumnHeader')">
          <DataTable.SortTrigger class="data-table-sort" v-bind="play('SortTrigger')">
            Name
            <DataTable.SortIndicator
              class="data-table-sort-indicator"
              v-bind="play('SortIndicator')"
            />
          </DataTable.SortTrigger>
        </DataTable.ColumnHeader>
        <DataTable.ColumnHeader column="role" class="data-table-head" v-bind="play('ColumnHeader')">
          <DataTable.SortTrigger class="data-table-sort" v-bind="play('SortTrigger')">
            Role
            <DataTable.SortIndicator
              class="data-table-sort-indicator"
              v-bind="play('SortIndicator')"
            />
          </DataTable.SortTrigger>
        </DataTable.ColumnHeader>
        <DataTable.ColumnHeader class="data-table-head" v-bind="play('ColumnHeader')"
          >Email</DataTable.ColumnHeader
        >
      </DataTable.Row>
    </DataTable.Header>
    <DataTable.Body v-bind="play('Body')">
      <DataTable.Row
        v-for="member in rows"
        :key="member.value"
        :value="member.value"
        class="data-table-row"
        v-bind="play('Row')"
      >
        <DataTable.RowHeader class="data-table-cell" v-bind="play('RowHeader')">{{
          member.name
        }}</DataTable.RowHeader>
        <DataTable.Cell class="data-table-cell" v-bind="play('Cell')">{{
          member.role
        }}</DataTable.Cell>
        <DataTable.Cell class="data-table-cell" v-bind="play('Cell')">
          <a class="data-table-link" :href="`mailto:${member.email}`">{{ member.email }}</a>
        </DataTable.Cell>
      </DataTable.Row>
    </DataTable.Body>
  </DataTable.Root>
</template>

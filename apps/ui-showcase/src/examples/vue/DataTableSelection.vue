<script setup lang="ts">
import { ref } from 'vue'
import { DataTable } from '@hamur/ui-vue/data-table'
import { play } from '../play'

const people = [
  { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
  { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
  { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
  { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
  { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
]
const value = ref<string[]>(['ada'])
</script>

<template>
  <div class="stack">
    <DataTable.Root
      v-model:value="value"
      class="data-table"
      aria-label="Recipients"
      selectable
      multiple
      v-bind="play('Root')"
    >
      <DataTable.Header>
        <DataTable.Row>
          <DataTable.ColumnHeader class="data-table-head data-table-check-column">
            <DataTable.SelectAllCheckbox
              class="data-table-checkbox"
              v-bind="play('SelectAllCheckbox')"
            >
              <DataTable.CheckboxIndicator
                class="data-table-check"
                v-bind="play('CheckboxIndicator')"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path class="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                  <path class="data-table-check-dash" d="M4 8h8" />
                </svg>
              </DataTable.CheckboxIndicator>
            </DataTable.SelectAllCheckbox>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Name</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Email</DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body>
        <DataTable.Row
          v-for="person in people"
          :key="person.value"
          :value="person.value"
          :disabled="person.away"
          class="data-table-row"
          v-bind="play('Row')"
        >
          <DataTable.Cell class="data-table-cell data-table-check-column">
            <DataTable.RowCheckbox class="data-table-checkbox" v-bind="play('RowCheckbox')">
              <DataTable.CheckboxIndicator class="data-table-check">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path class="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                  <path class="data-table-check-dash" d="M4 8h8" />
                </svg>
              </DataTable.CheckboxIndicator>
            </DataTable.RowCheckbox>
          </DataTable.Cell>
          <DataTable.RowHeader class="data-table-cell" v-bind="play('RowHeader')">{{
            person.name
          }}</DataTable.RowHeader>
          <DataTable.Cell class="data-table-cell">{{
            person.away ? 'Away until Monday' : person.email
          }}</DataTable.Cell>
        </DataTable.Row>
      </DataTable.Body>
    </DataTable.Root>
    <p class="muted">Selected: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>

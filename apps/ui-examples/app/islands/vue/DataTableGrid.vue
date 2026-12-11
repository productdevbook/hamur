<script setup lang="ts">
import { ref } from 'vue'
import { DataTable } from '@hamur/ui-vue/data-table'
import { play } from './_play'

interface Task {
  value: string
  title: string
  status: string
  owner: string
}

const tasks = ref<Task[]>([
  { value: 'audit', title: 'Audit the forms', status: 'In progress', owner: 'Ada' },
  { value: 'icons', title: 'Redraw the icons', status: 'Waiting', owner: 'Grace' },
  { value: 'docs', title: 'Write the docs', status: 'Done', owner: 'Alan' },
  { value: 'release', title: 'Cut the release', status: 'Waiting', owner: 'Katherine' },
])
const last = ref('none')

function remove(task: Task) {
  tasks.value = tasks.value.filter((t) => t.value !== task.value)
  last.value = `Deleted ${task.title}`
}
</script>

<template>
  <div class="stack">
    <DataTable.Root class="data-table" aria-label="Tasks" grid v-bind="play('Root')">
      <DataTable.Header>
        <DataTable.Row>
          <DataTable.ColumnHeader class="data-table-head">Task</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Status</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Owner</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Actions</DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body>
        <DataTable.Row
          v-for="task in tasks"
          :key="task.value"
          :value="task.value"
          class="data-table-row"
          v-bind="play('Row')"
          @action="last = `Opened ${task.title}`"
        >
          <DataTable.RowHeader class="data-table-cell" v-bind="play('RowHeader')">{{
            task.title
          }}</DataTable.RowHeader>
          <DataTable.Cell class="data-table-cell" v-bind="play('Cell')">{{
            task.status
          }}</DataTable.Cell>
          <DataTable.Cell class="data-table-cell">
            <button
              type="button"
              class="data-table-action"
              @click="last = `Messaged ${task.owner}`"
            >
              {{ task.owner }}
            </button>
          </DataTable.Cell>
          <DataTable.Cell class="data-table-cell">
            <span class="data-table-actions">
              <button
                type="button"
                class="data-table-action"
                :aria-label="`Edit ${task.title}`"
                @click="last = `Edited ${task.title}`"
              >
                Edit
              </button>
              <button
                type="button"
                class="data-table-action"
                :aria-label="`Delete ${task.title}`"
                @click="remove(task)"
              >
                Delete
              </button>
            </span>
          </DataTable.Cell>
        </DataTable.Row>
        <DataTable.Empty class="data-table-row" v-bind="play('Empty')">
          <DataTable.Cell class="data-table-cell data-table-empty" :colspan="4"
            >No tasks</DataTable.Cell
          >
        </DataTable.Empty>
      </DataTable.Body>
    </DataTable.Root>
    <p class="muted">Last action: {{ last }}</p>
  </div>
</template>

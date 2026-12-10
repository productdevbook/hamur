<script lang="ts">
  import { DataTable } from '@hamur/ui-svelte/data-table'
  import { play } from '../play'

  interface Task {
    value: string
    title: string
    status: string
    owner: string
  }

  let tasks = $state<Task[]>([
    { value: 'audit', title: 'Audit the forms', status: 'In progress', owner: 'Ada' },
    { value: 'icons', title: 'Redraw the icons', status: 'Waiting', owner: 'Grace' },
    { value: 'docs', title: 'Write the docs', status: 'Done', owner: 'Alan' },
    { value: 'release', title: 'Cut the release', status: 'Waiting', owner: 'Katherine' },
  ])
  let last = $state('none')

  function remove(task: Task) {
    tasks = tasks.filter((t) => t.value !== task.value)
    last = `Deleted ${task.title}`
  }
</script>

<div class="stack">
  <DataTable.Root class="data-table" aria-label="Tasks" grid {...play('Root')}>
    <DataTable.Header>
      <DataTable.Row>
        <DataTable.ColumnHeader class="data-table-head">Task</DataTable.ColumnHeader>
        <DataTable.ColumnHeader class="data-table-head">Status</DataTable.ColumnHeader>
        <DataTable.ColumnHeader class="data-table-head">Owner</DataTable.ColumnHeader>
        <DataTable.ColumnHeader class="data-table-head">Actions</DataTable.ColumnHeader>
      </DataTable.Row>
    </DataTable.Header>
    <DataTable.Body>
      {#each tasks as task (task.value)}
        <DataTable.Row
          value={task.value}
          class="data-table-row"
          {...play('Row', { onAction: () => (last = `Opened ${task.title}`) })}
        >
          <DataTable.RowHeader class="data-table-cell" {...play('RowHeader')}>{task.title}</DataTable.RowHeader>
          <DataTable.Cell class="data-table-cell" {...play('Cell')}>{task.status}</DataTable.Cell>
          <DataTable.Cell class="data-table-cell">
            <button type="button" class="data-table-action" onclick={() => (last = `Messaged ${task.owner}`)}>
              {task.owner}
            </button>
          </DataTable.Cell>
          <DataTable.Cell class="data-table-cell">
            <span class="data-table-actions">
              <button
                type="button"
                class="data-table-action"
                aria-label="Edit {task.title}"
                onclick={() => (last = `Edited ${task.title}`)}
              >
                Edit
              </button>
              <button type="button" class="data-table-action" aria-label="Delete {task.title}" onclick={() => remove(task)}>
                Delete
              </button>
            </span>
          </DataTable.Cell>
        </DataTable.Row>
      {/each}
      <DataTable.Empty class="data-table-row" {...play('Empty')}>
        <DataTable.Cell class="data-table-cell data-table-empty" colspan={4}>No tasks</DataTable.Cell>
      </DataTable.Empty>
    </DataTable.Body>
  </DataTable.Root>
  <p class="muted">Last action: {last}</p>
</div>

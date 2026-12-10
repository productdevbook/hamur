import * as React from 'react'
import { DataTable } from '@hamur/ui-react/data-table'
import { play } from '../play'

interface Task {
  value: string
  title: string
  status: string
  owner: string
}

const initial: Task[] = [
  { value: 'audit', title: 'Audit the forms', status: 'In progress', owner: 'Ada' },
  { value: 'icons', title: 'Redraw the icons', status: 'Waiting', owner: 'Grace' },
  { value: 'docs', title: 'Write the docs', status: 'Done', owner: 'Alan' },
  { value: 'release', title: 'Cut the release', status: 'Waiting', owner: 'Katherine' },
]

export default function DataTableGridExample() {
  const [tasks, setTasks] = React.useState(initial)
  const [last, setLast] = React.useState('none')
  return (
    <div className="stack">
      <DataTable.Root className="data-table" aria-label="Tasks" grid {...play('Root')}>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader className="data-table-head">Task</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Status</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Owner</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Actions</DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          {tasks.map((task) => (
            <DataTable.Row
              key={task.value}
              value={task.value}
              className="data-table-row"
              {...play('Row', { onAction: () => setLast(`Opened ${task.title}`) })}
            >
              <DataTable.RowHeader className="data-table-cell" {...play('RowHeader')}>
                {task.title}
              </DataTable.RowHeader>
              <DataTable.Cell className="data-table-cell" {...play('Cell')}>
                {task.status}
              </DataTable.Cell>
              <DataTable.Cell className="data-table-cell">
                <button
                  type="button"
                  className="data-table-action"
                  onClick={() => setLast(`Messaged ${task.owner}`)}
                >
                  {task.owner}
                </button>
              </DataTable.Cell>
              <DataTable.Cell className="data-table-cell">
                <span className="data-table-actions">
                  <button
                    type="button"
                    className="data-table-action"
                    aria-label={`Edit ${task.title}`}
                    onClick={() => setLast(`Edited ${task.title}`)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="data-table-action"
                    aria-label={`Delete ${task.title}`}
                    onClick={() => {
                      setTasks((previous) => previous.filter((t) => t.value !== task.value))
                      setLast(`Deleted ${task.title}`)
                    }}
                  >
                    Delete
                  </button>
                </span>
              </DataTable.Cell>
            </DataTable.Row>
          ))}
          <DataTable.Empty className="data-table-row" {...play('Empty')}>
            <DataTable.Cell className="data-table-cell data-table-empty" colSpan={4}>
              No tasks
            </DataTable.Cell>
          </DataTable.Empty>
        </DataTable.Body>
      </DataTable.Root>
      <p className="muted">Last action: {last}</p>
    </div>
  )
}

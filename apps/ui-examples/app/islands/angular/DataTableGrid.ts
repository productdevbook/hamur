import { Component, signal } from '@angular/core'
import { DataTable } from '@hamur/ui-angular/data-table'

interface Task {
  value: string
  title: string
  status: string
  owner: string
}

@Component({
  selector: 'data-table-grid-example',
  imports: [DataTable],
  template: `
    <div class="stack">
      <table hamurDataTableRoot class="data-table" aria-label="Tasks" grid>
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader class="data-table-head">Task</th>
            <th hamurDataTableColumnHeader class="data-table-head">Status</th>
            <th hamurDataTableColumnHeader class="data-table-head">Owner</th>
            <th hamurDataTableColumnHeader class="data-table-head">Actions</th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          @for (task of tasks(); track task.value) {
            <tr
              hamurDataTableRow
              [value]="task.value"
              class="data-table-row"
              [onAction]="open(task)"
            >
              <th hamurDataTableRowHeader class="data-table-cell">{{ task.title }}</th>
              <td hamurDataTableCell class="data-table-cell">{{ task.status }}</td>
              <td hamurDataTableCell class="data-table-cell">
                <button
                  type="button"
                  class="data-table-action"
                  (click)="last.set('Messaged ' + task.owner)"
                >
                  {{ task.owner }}
                </button>
              </td>
              <td hamurDataTableCell class="data-table-cell">
                <span class="data-table-actions">
                  <button
                    type="button"
                    class="data-table-action"
                    [attr.aria-label]="'Edit ' + task.title"
                    (click)="last.set('Edited ' + task.title)"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    class="data-table-action"
                    [attr.aria-label]="'Delete ' + task.title"
                    (click)="remove(task)"
                  >
                    Delete
                  </button>
                </span>
              </td>
            </tr>
          }
          <tr hamurDataTableEmpty class="data-table-row">
            <td hamurDataTableCell class="data-table-cell data-table-empty" colspan="4">
              No tasks
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted">Last action: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  tasks = signal<Task[]>([
    { value: 'audit', title: 'Audit the forms', status: 'In progress', owner: 'Ada' },
    { value: 'icons', title: 'Redraw the icons', status: 'Waiting', owner: 'Grace' },
    { value: 'docs', title: 'Write the docs', status: 'Done', owner: 'Alan' },
    { value: 'release', title: 'Cut the release', status: 'Waiting', owner: 'Katherine' },
  ])
  last = signal('none')
  private readonly actions = new Map<string, () => void>()

  // One stable handler per row: a new function on every check would rebind the input.
  open(task: Task) {
    let action = this.actions.get(task.value)
    if (!action) {
      action = () => this.last.set(`Opened ${task.title}`)
      this.actions.set(task.value, action)
    }
    return action
  }

  remove(task: Task) {
    this.tasks.update((tasks) => tasks.filter((t) => t.value !== task.value))
    this.last.set(`Deleted ${task.title}`)
  }
}

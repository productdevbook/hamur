import { Component, signal } from '@angular/core'
import { GridList } from '@hamur/ui-angular/grid-list'

interface File {
  value: string
  name: string
  details: string
}

@Component({
  selector: 'grid-list-example',
  imports: [GridList],
  template: `
    <div class="stack">
      <div hamurGridListRoot class="grid-list" aria-label="Files" selectable defaultValue="report">
        @for (file of files(); track file.value) {
          <div
            hamurGridListItem
            [value]="file.value"
            class="grid-list-item"
            [onAction]="opener(file)"
          >
            <div hamurGridListItemContent class="grid-list-cell">
              <span class="grid-list-body">
                <span hamurGridListItemText class="grid-list-text">{{ file.name }}</span>
                <span hamurGridListItemDescription class="grid-list-description">{{
                  file.details
                }}</span>
              </span>
              <button
                type="button"
                class="grid-list-action"
                (click)="last.set('Shared ' + file.name)"
              >
                Share
              </button>
              <button
                type="button"
                class="grid-list-action"
                [attr.aria-label]="'Delete ' + file.name"
                (click)="remove(file)"
              >
                Delete
              </button>
            </div>
          </div>
        }
        <div hamurGridListEmpty class="grid-list-empty">No files</div>
      </div>
      <p class="muted">Last action: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  files = signal<File[]>([
    { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
    { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
    { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
    { value: 'photo', name: 'Photo.jpg', details: '3.1 MB, edited last week' },
  ])
  last = signal('none')

  // One action function per row, kept, so the row's `onAction` input does not change on each check.
  private readonly openers = new Map<string, () => void>()
  opener(file: File) {
    let open = this.openers.get(file.value)
    if (!open) {
      open = () => this.last.set(`Opened ${file.name}`)
      this.openers.set(file.value, open)
    }
    return open
  }

  remove(file: File) {
    this.files.update((files) => files.filter((f) => f.value !== file.value))
    this.last.set(`Deleted ${file.name}`)
  }
}

import { Component, signal } from '@angular/core'
import { GridList } from '@hamur/ui-angular/grid-list'
import { SwipeActions } from '@hamur/ui-angular/swipe-actions'

@Component({
  selector: 'swipe-actions-grid-list-example',
  imports: [GridList, SwipeActions],
  template: `
    <div class="stack">
      <div hamurGridListRoot class="swipe-actions-list" aria-label="Files">
        @for (file of files(); track file.name) {
          <div
            hamurGridListItem
            [value]="file.name"
            class="swipe-actions-item"
            [onAction]="opener(file.name)"
          >
            <div hamurGridListItemContent>
              <div hamurSwipeActionsRoot class="swipe-actions">
                <div hamurSwipeActionsContent class="swipe-actions-content">
                  <span class="swipe-actions-body">
                    <span class="swipe-actions-name">{{ file.name }}</span>
                    <span class="swipe-actions-detail">{{ file.details }}</span>
                  </span>
                  <button hamurSwipeActionsTrigger class="swipe-actions-trigger" [attr.aria-label]="'Actions for ' + file.name">
                    More
                  </button>
                </div>
                <div hamurSwipeActionsActions class="swipe-actions-actions">
                  <button
                    hamurSwipeActionsAction
                    class="swipe-actions-action"
                    (click)="last.set('Shared ' + file.name)"
                  >
                    Share
                  </button>
                  <button
                    hamurSwipeActionsAction
                    class="swipe-actions-action swipe-actions-danger"
                    (click)="remove(file.name)"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      </div>
      <p class="muted">Last action: {{ last() }}</p>
    </div>
  `,
})
export default class Example {
  files = signal([
    { name: 'Report.pdf', details: '2.4 MB, edited today' },
    { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
    { name: 'Notes.md', details: '12 KB, edited Monday' },
  ])
  last = signal('none')

  // One action function per row, kept, so the row's `onAction` input does not change on each check.
  private readonly openers = new Map<string, () => void>()
  opener(name: string) {
    let open = this.openers.get(name)
    if (!open) {
      open = () => this.last.set(`Opened ${name}`)
      this.openers.set(name, open)
    }
    return open
  }

  remove(name: string) {
    this.files.update((files) => files.filter((file) => file.name !== name))
    this.last.set(`Deleted ${name}`)
  }
}

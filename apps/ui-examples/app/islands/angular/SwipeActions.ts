import { Component, ElementRef, signal, viewChild } from '@angular/core'
import { SwipeActions } from '@hamur/ui-angular/swipe-actions'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

@Component({
  selector: 'swipe-actions-example',
  imports: [SwipeActions],
  template: `
    <div class="stack">
      <ul #list class="swipe-actions-list" aria-label="Files">
        @for (file of files(); track file.name) {
          <li>
            <div hamurSwipeActionsRoot class="swipe-actions">
              <div hamurSwipeActionsActions side="start" class="swipe-actions-actions">
                <button hamurSwipeActionsAction class="swipe-actions-action" (click)="status.set('Pinned ' + file.name)">Pin</button>
              </div>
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
                  (click)="remove(file.name, 'Archived')"
                >
                  Archive
                </button>
                <button
                  hamurSwipeActionsAction
                  class="swipe-actions-action swipe-actions-danger"
                  fullSwipe
                  (click)="remove(file.name, 'Deleted')"
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        }
      </ul>
      <div class="swipe-actions-bar">
        <p class="muted" role="status">{{ status() }}</p>
        <button
          #undoButton
          type="button"
          class="swipe-actions-button"
          [disabled]="!removed()"
          (click)="undo()"
        >
          Undo
        </button>
      </div>
    </div>
  `,
})
export default class Example {
  files = signal(FILES)
  status = signal('Swipe a row, or press More')
  removed = signal<{ name: string; index: number } | null>(null)
  private readonly list = viewChild.required<ElementRef<HTMLUListElement>>('list')
  private readonly undoButton = viewChild.required<ElementRef<HTMLButtonElement>>('undoButton')

  remove(name: string, verb: string) {
    const index = this.files().findIndex((file) => file.name === name)
    this.removed.set({ name, index })
    this.files.set(this.files().filter((file) => file.name !== name))
    this.status.set(`${verb} ${name}`)
    // The row is gone: focus goes to the next row's Trigger, else the previous one's, else Undo.
    setTimeout(() => {
      const triggers =
        this.list().nativeElement.querySelectorAll<HTMLElement>('.swipe-actions-trigger')
      const next = triggers[Math.min(index, triggers.length - 1)] ?? this.undoButton().nativeElement
      next.focus()
    })
  }

  undo() {
    const last = this.removed()
    if (!last) return
    const next = this.files().slice()
    next.splice(last.index, 0, FILES.find((file) => file.name === last.name)!)
    this.files.set(next)
    this.removed.set(null)
    this.status.set(`Restored ${last.name}`)
  }
}

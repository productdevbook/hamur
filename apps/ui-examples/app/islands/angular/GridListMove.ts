import { Component, signal } from '@angular/core'
import { GridList, type GridListItemMoveEvent } from '@hamur/ui-angular/grid-list'

const labels: Record<string, string> = {
  intro: 'Intro',
  river: 'River Song',
  night: 'Night Drive',
  morning: 'Morning Light',
  outro: 'Outro',
}

interface Move {
  items: string[]
  target: string
  position: 'before' | 'after'
}

@Component({
  selector: 'grid-list-move-example',
  imports: [GridList],
  template: `
    <div class="stack">
      <div
        hamurGridListRoot
        class="grid-list"
        aria-label="Playlist"
        allowMove
        (itemMove)="onItemMove($event)"
      >
        @for (value of order(); track value; let index = $index) {
          <div hamurGridListItem [value]="value" class="grid-list-item">
            <div hamurGridListItemContent class="grid-list-cell">
              <span hamurGridListItemHandle class="grid-list-handle">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" />
                </svg>
              </span>
              <span class="grid-list-number">{{ index + 1 }}</span>
              <span hamurGridListItemText class="grid-list-text">{{ labels[value] }}</span>
            </div>
          </div>
        }
      </div>
      <p class="muted">Drag a row by its handle, or press Ctrl+X on it, move and press Ctrl+V.</p>
    </div>
  `,
})
export default class Example {
  readonly labels = labels
  order = signal(Object.keys(labels))

  /** The app applies a move to its own data: the moved rows out, then in before or after the target. */
  onItemMove(event: GridListItemMoveEvent) {
    const { items, target, position } = event.move as Move
    const rest = this.order().filter((value) => !items.includes(value))
    const index = rest.indexOf(target) + (position === 'after' ? 1 : 0)
    this.order.set([...rest.slice(0, index), ...items, ...rest.slice(index)])
  }
}

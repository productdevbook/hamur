import { Component, signal } from '@angular/core'
import { Tree, type TreeItemMoveEvent } from '@hamur/ui-angular/tree'

const labels: Record<string, string> = {
  inbox: 'Inbox',
  archive: 'Archive',
  report: 'Report.pdf',
  invoice: 'Invoice.pdf',
  minutes: 'Minutes.txt',
  notes: 'Notes.md',
}
// Folders stay at the top level; mail moves between them or to the top level.
const folders = ['inbox', 'archive']

interface Move {
  items: string[]
  target: string | null
  position: 'before' | 'after' | 'inside'
}

@Component({
  selector: 'tree-move-example',
  imports: [Tree],
  template: `
    <div class="stack">
      <div
        hamurTreeRoot
        class="tree"
        aria-label="Mail"
        allowMove
        [defaultExpanded]="folders"
        [canMove]="canMove"
        (itemMove)="onItemMove($event)"
      >
        @for (value of lists().root; track value) {
          <div hamurTreeItem [value]="value" class="tree-item">
            <div hamurTreeItemContent class="tree-row">
              <span hamurTreeItemToggle keepMounted class="tree-toggle">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </span>
              <span hamurTreeItemText class="tree-text">{{ labels[value] }}</span>
            </div>
            @if (lists()[value]?.length) {
              <div hamurTreeGroup class="tree-group">
                @for (child of lists()[value]; track child) {
                  <div hamurTreeItem [value]="child" class="tree-item">
                    <div hamurTreeItemContent class="tree-row">
                      <span hamurTreeItemToggle keepMounted class="tree-toggle"></span>
                      <span hamurTreeItemText class="tree-text">{{ labels[child] }}</span>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
      <p class="muted">Drag a row, or press Ctrl+X on it, move to a place and press Ctrl+V.</p>
    </div>
  `,
})
export default class Example {
  readonly labels = labels
  readonly folders = folders
  // The children of each folder, and of the top level (`root`).
  lists = signal<Record<string, string[]>>({
    root: ['inbox', 'archive', 'notes'],
    inbox: ['report', 'invoice'],
    archive: ['minutes'],
  })

  canMove = ({ items, target, position }: Move) => {
    const movesFolder = items.some((value) => folders.includes(value))
    if (position === 'inside') {
      return target !== null && folders.includes(target) && !movesFolder
    }
    return !movesFolder || this.lists().root.includes(target!)
  }

  /** The app applies a move to its own data: out of the old lists, then into the new place. */
  onItemMove(event: TreeItemMoveEvent) {
    const { items, target, position } = event.move as Move
    const next: Record<string, string[]> = {}
    for (const [key, list] of Object.entries(this.lists())) {
      next[key] = list.filter((value) => !items.includes(value))
    }
    if (position === 'inside') {
      const key = target ?? 'root'
      next[key] = [...(next[key] ?? []), ...items]
    } else {
      const parent = Object.keys(next).find((key) => next[key].includes(target!))!
      const index = next[parent].indexOf(target!) + (position === 'after' ? 1 : 0)
      next[parent] = [...next[parent].slice(0, index), ...items, ...next[parent].slice(index)]
    }
    this.lists.set(next)
  }
}

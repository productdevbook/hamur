import { Component, computed, signal } from '@angular/core'
import { Tree } from '@hamur/ui-angular/tree'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10

// 50 folders of 20 files: every item, mounted or not, through `items` and `getItemChildren`.
const folders = Array.from({ length: 50 }, (_, index) => `folder-${index + 1}`)
const filesOf = (folder: string) =>
  Array.from({ length: 20 }, (_, index) => `${folder}/file-${index + 1}`)
const getItemChildren = (value: string) => (value.includes('/') ? undefined : filesOf(value))
const getLabel = (value: string) =>
  value.includes('/')
    ? `File ${value.split('/file-')[1]}.txt`
    : `Folder ${value.slice('folder-'.length)}`

@Component({
  selector: 'tree-virtualized-example',
  imports: [Tree],
  template: `
    <div class="field">
      <div id="tree-virtual-label" class="tree-label">1,050 files</div>
      <div #scroller class="tree-scroller" (scroll)="scrollTop.set(scroller.scrollTop)">
        <div
          hamurTreeRoot
          class="tree tree-virtual"
          aria-labelledby="tree-virtual-label"
          virtualized
          [items]="folders"
          [getItemChildren]="getItemChildren"
          [itemToStringLabel]="getLabel"
          [expanded]="expanded()"
          (expandedChange)="expanded.set([...$event.value])"
          (itemHighlighted)="scrollToIndex(scroller, $event.details.index)"
          [style.height.px]="visible().length * ROW"
        >
          @for (value of rows(); track value; let offset = $index) {
            <div
              hamurTreeItem
              [value]="value"
              [index]="first() + offset"
              class="tree-item"
              [style.transform]="'translateY(' + (first() + offset) * ROW + 'px)'"
            >
              <div hamurTreeItemContent class="tree-row">
                <span hamurTreeItemToggle keepMounted class="tree-toggle">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M6 4l4 4-4 4" />
                  </svg>
                </span>
                <span hamurTreeItemText class="tree-text">{{ getLabel(value) }}</span>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly ROW = ROW
  readonly folders = folders
  readonly getItemChildren = getItemChildren
  readonly getLabel = getLabel
  scrollTop = signal(0)
  expanded = signal<string[]>(['folder-1'])

  // The tree asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  scrollToIndex(scroller: HTMLElement, index: number) {
    const top = index * ROW
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (top + ROW > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ROW - scroller.clientHeight
    }
    this.scrollTop.set(scroller.scrollTop)
  }

  // The visible rows, as the app computes them from its data and the open folders.
  visible = computed(() =>
    folders.flatMap((folder) =>
      this.expanded().includes(folder) ? [folder, ...filesOf(folder)] : [folder],
    ),
  )
  first = computed(() => Math.max(0, Math.floor(this.scrollTop() / ROW) - OVERSCAN))
  rows = computed(() =>
    this.visible().slice(
      this.first(),
      Math.min(this.visible().length, Math.ceil((this.scrollTop() + VIEWPORT) / ROW) + OVERSCAN),
    ),
  )
}

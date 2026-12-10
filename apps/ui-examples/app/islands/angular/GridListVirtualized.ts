import { Component, computed, signal } from '@angular/core'
import { GridList } from '@hamur/ui-angular/grid-list'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 40
const VIEWPORT = 280
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, the page keys and typeahead work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Message ${String(item).padStart(4, '0')}`

@Component({
  selector: 'grid-list-virtualized-example',
  imports: [GridList],
  template: `
    <div class="field">
      <div id="grid-list-virtual-label" class="grid-list-label">1,000 messages</div>
      <div #scroller class="grid-list-scroller" (scroll)="scrollTop.set(scroller.scrollTop)">
        <div
          hamurGridListRoot
          class="grid-list grid-list-virtual"
          aria-labelledby="grid-list-virtual-label"
          [items]="items"
          virtualized
          [itemToStringLabel]="getLabel"
          (itemHighlighted)="scrollToIndex(scroller, $event.details.index)"
          [style.height.px]="COUNT * ROW"
        >
          @for (item of rows(); track item; let offset = $index) {
            <div
              hamurGridListItem
              [value]="item"
              [index]="first() + offset"
              class="grid-list-item"
              [style.transform]="'translateY(' + (first() + offset) * ROW + 'px)'"
            >
              <div hamurGridListItemContent class="grid-list-cell">
                <span hamurGridListItemText class="grid-list-text">{{ getLabel(item) }}</span>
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
  readonly COUNT = COUNT
  readonly items = items
  readonly getLabel = getLabel
  scrollTop = signal(0)

  // The list asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  scrollToIndex(scroller: HTMLElement, index: number) {
    const top = index * ROW
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (top + ROW > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ROW - scroller.clientHeight
    }
    this.scrollTop.set(scroller.scrollTop)
  }

  first = computed(() => Math.max(0, Math.floor(this.scrollTop() / ROW) - OVERSCAN))
  rows = computed(() =>
    items.slice(
      this.first(),
      Math.min(COUNT, Math.ceil((this.scrollTop() + VIEWPORT) / ROW) + OVERSCAN),
    ),
  )
}

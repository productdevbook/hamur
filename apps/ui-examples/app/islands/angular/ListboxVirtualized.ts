import { Component, computed, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, Page Up, Page Down, looping, typeahead and ranges work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Item ${String(item).padStart(4, '0')}`

@Component({
  selector: 'listbox-virtualized-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-virtual-label" class="listbox-label">1,000 items</div>
      <div #scroller class="listbox-scroller" (scroll)="scrollTop.set(scroller.scrollTop)">
        <div
          hamurListboxRoot
          class="listbox listbox-virtual"
          aria-labelledby="listbox-virtual-label"
          [items]="items"
          virtualized
          [itemToStringLabel]="getLabel"
          (itemHighlighted)="scrollToIndex(scroller, $event.details.index)"
          [style.height.px]="COUNT * ROW"
        >
          @for (item of rows(); track item; let offset = $index) {
            <div
              hamurListboxItem
              [value]="item"
              [index]="first() + offset"
              class="listbox-item"
              [style.transform]="'translateY(' + (first() + offset) * ROW + 'px)'"
            >
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ getLabel(item) }}</div>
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

  // Like Combobox: the listbox asks for the item at `index` to be scrolled into view, then focuses
  // it once its row has mounted.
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

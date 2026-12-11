import { Component, computed, ElementRef, signal, viewChild } from '@angular/core'
import { Combobox, useComboboxFilter } from '@hamur/ui-angular/combobox'

interface VirtualizedItem {
  id: string
  name: string
}

// Upstream windows the list with @tanstack/react-virtual; this one does the same by hand with
// rows of a fixed height. It filters the items itself (the `filteredItems` input), since Angular
// has no `useFilteredItems`.
const ROW = 32
const PAD = 4
const VIEWPORT = 260
const OVERSCAN = 20

const virtualizedItems: VirtualizedItem[] = Array.from({ length: 10000 }, (_, index) => {
  const id = String(index + 1)
  const indexLabel = id.padStart(4, '0')
  return { id, name: `Item ${indexLabel}` }
})

@Component({
  selector: 'combobox-virtualized-example',
  imports: [Combobox],
  template: `
    <ng-container
      hamurComboboxRoot
      virtualized
      [items]="items"
      [filteredItems]="filteredItems()"
      [itemToStringLabel]="getItemLabel"
      (inputValueChange)="onInputValueChange($event.value, $event.details.reason)"
      (openChangeComplete)="$event || resetScroll()"
      (itemHighlighted)="onItemHighlighted($event.value, $event.details)"
    >
      <label class="field">
        <span class="select-label">Search 10,000 items</span>
        <input hamurComboboxInput class="input" />
      </label>
      <ng-template hamurComboboxPortal>
        <div hamurComboboxPositioner class="select-positioner" [sideOffset]="4">
          <div hamurComboboxPopup class="select-popup combobox-popup">
            <div hamurComboboxEmpty>
              <div class="combobox-empty">No items found.</div>
            </div>
            <div hamurComboboxList>
              @if (filteredItems().length) {
                <div
                  #scroller
                  role="presentation"
                  class="select-list combobox-scroller"
                  (scroll)="scrollTop.set(scroller.scrollTop)"
                >
                  <div role="presentation" class="combobox-virtual" [style.height.px]="totalSize()">
                    @for (index of rows(); track index) {
                      <div
                        hamurComboboxItem
                        [index]="index"
                        [attr.data-index]="index"
                        [value]="filteredItems()[index]"
                        class="select-item"
                        [attr.aria-setsize]="filteredItems().length"
                        [attr.aria-posinset]="index + 1"
                        [style.top.px]="0"
                        [style.transform]="'translateY(' + (PAD + index * ROW) + 'px)'"
                      >
                        <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                        <span class="select-item-text">{{ filteredItems()[index].name }}</span>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly ROW = ROW
  readonly PAD = PAD
  items = virtualizedItems
  private contains = useComboboxFilter().contains
  private query = signal('')
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller')

  filteredItems = computed(() => {
    const query = this.query()
    return query === ''
      ? virtualizedItems
      : virtualizedItems.filter((item) => this.contains(item.name, query))
  })

  scrollTop = signal(0)
  totalSize = computed(() => this.filteredItems().length * ROW + PAD * 2)
  rows = computed(() => {
    const count = this.filteredItems().length
    const first = Math.max(0, Math.floor((this.scrollTop() - PAD) / ROW) - OVERSCAN)
    const last = Math.min(count, Math.ceil((this.scrollTop() + VIEWPORT) / ROW) + OVERSCAN)
    const out: number[] = []
    for (let index = first; index < last; index += 1) {
      out.push(index)
    }
    return out
  })

  getItemLabel = (item: VirtualizedItem | null) => (item ? item.name : '')

  onInputValueChange(input: string | number | readonly string[], reason: string) {
    const value = String(input)
    // Only typing filters; a picked item's label in the input shows every item again.
    this.query.set(reason === 'input-change' ? value : '')
    this.resetScroll()
  }

  // A new list, or the popup closing, starts the window at the top again.
  resetScroll() {
    this.scrollTop.set(0)
    const element = this.scroller()?.nativeElement
    if (element) element.scrollTop = 0
  }

  onItemHighlighted(item: VirtualizedItem | undefined, details: { reason: string; index: number }) {
    const { reason, index } = details
    if (!item) {
      return
    }
    const isStart = index === 0
    const isEnd = index === this.filteredItems().length - 1
    const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))
    if (shouldScroll) {
      queueMicrotask(() => {
        this.scrollToIndex(index, isEnd ? 'start' : 'end')
      })
    }
  }

  private scrollToIndex(index: number, align: 'start' | 'end') {
    const element = this.scroller()?.nativeElement
    if (!element) return
    const start = PAD + index * ROW
    element.scrollTop = align === 'start' ? start - PAD : start + ROW + PAD - element.clientHeight
  }
}

import { Component, signal } from '@angular/core'
import { Composite, type CompositeRootHighlightedIndexChangeEvent } from '@hamur/ui-angular/composite'

@Component({
  selector: 'composite-listbox-example',
  imports: [Composite],
  template: `
    <div class="stack">
      <div
        hamurCompositeRoot
        class="composite-list"
        role="listbox"
        aria-label="Fruit"
        orientation="vertical"
        loopFocus
        typeahead
        enableHomeAndEndKeys
        (highlightedIndexChange)="onHighlightedIndexChange($event)"
      >
        @for (fruit of fruits; track fruit) {
          <div
            hamurCompositeItem
            class="composite-option"
            role="option"
            [label]="fruit"
            [attr.aria-selected]="selected() === fruit"
            (click)="selected.set(fruit)"
          >
            {{ fruit }}
          </div>
        }
      </div>
      <p class="muted">Selected: {{ selected() }}</p>
    </div>
  `,
})
export default class Example {
  fruits = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango']
  selected = signal(this.fruits[0])

  onHighlightedIndexChange({ index, details }: CompositeRootHighlightedIndexChangeEvent) {
    if (details.reason === 'keyboard') this.selected.set(this.fruits[index])
  }
}

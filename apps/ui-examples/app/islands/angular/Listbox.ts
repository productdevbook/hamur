import { Component } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-fruit-label" class="listbox-label">Favorite fruit</div>
      <div
        hamurListboxRoot
        class="listbox"
        defaultValue="banana"
        aria-labelledby="listbox-fruit-label"
      >
        @for (fruit of fruits; track fruit.value) {
          <div
            hamurListboxItem
            [value]="fruit.value"
            [disabled]="fruit.disabled"
            class="listbox-item"
          >
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ fruit.label }}</div>
          </div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  fruits = [
    { value: 'apple', label: 'Apple', disabled: false },
    { value: 'banana', label: 'Banana', disabled: false },
    { value: 'blueberry', label: 'Blueberry', disabled: false },
    { value: 'grape', label: 'Grape', disabled: true },
    { value: 'mango', label: 'Mango', disabled: false },
    { value: 'pineapple', label: 'Pineapple', disabled: false },
  ]
}

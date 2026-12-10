import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-multiple-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-toppings-label" class="listbox-label">Toppings</div>
      <div
        hamurListboxRoot
        class="listbox"
        aria-labelledby="listbox-toppings-label"
        [multiple]="true"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        @for (topping of toppings; track topping.value) {
          <div hamurListboxItem [value]="topping.value" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ topping.label }}</div>
          </div>
        }
      </div>
      <p class="muted">Selected: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'mushrooms', label: 'Mushrooms' },
    { value: 'olives', label: 'Olives' },
    { value: 'onions', label: 'Onions' },
    { value: 'peppers', label: 'Peppers' },
    { value: 'tomatoes', label: 'Tomatoes' },
  ]
  value = signal<string[]>(['cheese', 'olives'])
}

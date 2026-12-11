import { Component } from '@angular/core'
import {
  Listbox,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
} from '@hamur/ui/angular/listbox/listbox'

// shadcn has no Listbox; its box is the Input's and its rows are the Select's items.
@Component({
  selector: 'ui-listbox-multiple-demo',
  imports: [Listbox, ListboxItem, ListboxItemIndicator, ListboxItemText],
  template: `
    <div
      uiListbox
      aria-label="Toppings"
      multiple
      [defaultValue]="['cheese', 'olives']"
      class="w-64"
    >
      @for (topping of toppings; track topping.value) {
        <div uiListboxItem [value]="topping.value">
          <span uiListboxItemText>{{ topping.label }}</span>
          <span uiListboxItemIndicator keepMounted></span>
        </div>
      }
    </div>
  `,
})
export default class Example {
  toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'mushrooms', label: 'Mushrooms' },
    { value: 'olives', label: 'Olives' },
    { value: 'onions', label: 'Onions' },
  ]
}

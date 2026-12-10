import { Component } from '@angular/core'
import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '@hamur/ui/angular/listbox/listbox'

// shadcn has no Listbox; its box is the Input's and its rows are the Select's items.
@Component({
  selector: 'ui-listbox-demo',
  imports: [
    Listbox,
    ListboxGroup,
    ListboxGroupLabel,
    ListboxItem,
    ListboxItemIndicator,
    ListboxItemText,
    ListboxSeparator,
  ],
  template: `
    <div uiListbox aria-label="Produce" defaultValue="banana" class="w-64">
      <div uiListboxGroup>
        <div uiListboxGroupLabel>Fruits</div>
        @for (fruit of fruits; track fruit.value) {
          <div uiListboxItem [value]="fruit.value" [disabled]="fruit.disabled ?? false">
            <span uiListboxItemText>{{ fruit.label }}</span>
            <span uiListboxItemIndicator></span>
          </div>
        }
      </div>
      <div uiListboxSeparator></div>
      <div uiListboxGroup>
        <div uiListboxGroupLabel>Vegetables</div>
        @for (vegetable of vegetables; track vegetable.value) {
          <div uiListboxItem [value]="vegetable.value">
            <span uiListboxItemText>{{ vegetable.label }}</span>
            <span uiListboxItemIndicator></span>
          </div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  fruits: { value: string; label: string; disabled?: boolean }[] = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'blueberry', label: 'Blueberry', disabled: true },
  ]

  vegetables = [
    { value: 'carrot', label: 'Carrot' },
    { value: 'spinach', label: 'Spinach' },
  ]
}

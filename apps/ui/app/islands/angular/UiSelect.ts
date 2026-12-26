import { Component } from '@angular/core'
import { SelectPortal } from '@hamur/ui-angular/select'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@hamur/ui/angular/select/select'

const items = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Blueberry', value: 'blueberry' },
  { label: 'Grapes', value: 'grapes' },
  { label: 'Pineapple', value: 'pineapple' },
]

@Component({
  selector: 'ui-select-demo',
  imports: [
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectPortal,
    SelectTrigger,
    SelectValue,
  ],
  template: `
    <ng-container uiSelect [items]="items">
      <button uiSelectTrigger aria-label="Fruit" class="w-full max-w-48">
        <span uiSelectValue placeholder="Select a fruit"></span>
      </button>
      <ng-template hamurSelectPortal>
        <div uiSelectContent>
          <div uiSelectGroup>
            <div uiSelectLabel>Fruits</div>
            @for (item of items; track item.value) {
              <div uiSelectItem [value]="item.value">{{ item.label }}</div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly items = items
}

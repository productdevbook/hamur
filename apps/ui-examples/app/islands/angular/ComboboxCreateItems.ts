import { Component } from '@angular/core'
import { Combobox, createComboboxItems } from '@hamur/ui-angular/combobox'

interface Fruit {
  id: string
  name: string
}

const fruits: Fruit[] = [
  { id: 'apple', name: 'Apple' },
  { id: 'banana', name: 'Banana' },
  { id: 'orange', name: 'Orange' },
  { id: 'pineapple', name: 'Pineapple' },
  { id: 'grape', name: 'Grape' },
  { id: 'mango', name: 'Mango' },
  { id: 'strawberry', name: 'Strawberry' },
  { id: 'blueberry', name: 'Blueberry' },
  { id: 'raspberry', name: 'Raspberry' },
  { id: 'blackberry', name: 'Blackberry' },
  { id: 'cherry', name: 'Cherry' },
  { id: 'peach', name: 'Peach' },
  { id: 'pear', name: 'Pear' },
  { id: 'plum', name: 'Plum' },
  { id: 'kiwi', name: 'Kiwi' },
  { id: 'watermelon', name: 'Watermelon' },
]

@Component({
  selector: 'combobox-create-items-example',
  imports: [Combobox],
  template: `
    <ng-container hamurComboboxRoot [items]="items" defaultValue="banana">
      <label class="field">
        <span class="select-label">Choose a fruit</span>
        <div hamurComboboxInputGroup class="combobox">
          <input hamurComboboxInput class="combobox-input" placeholder="e.g. Apple" />
          <button hamurComboboxClear class="combobox-button" aria-label="Clear selection">×</button>
          <button hamurComboboxTrigger class="combobox-button" aria-label="Open popup">
            <span hamurComboboxIcon class="select-icon"></span>
          </button>
        </div>
      </label>
      <ng-template hamurComboboxPortal>
        <div hamurComboboxPositioner class="select-positioner" [sideOffset]="6">
          <div hamurComboboxPopup class="select-popup combobox-popup">
            <div hamurComboboxEmpty class="combobox-empty">No fruits found.</div>
            <div hamurComboboxList class="select-list">
              <ng-template hamurComboboxCollection let-item>
                <div hamurComboboxItem [value]="item.id" class="select-item">
                  <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                  <span class="select-item-text">{{ item.name }}</span>
                </div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  // The value is the id, the label the name.
  items = createComboboxItems(fruits, {
    getValue: (fruit: Fruit) => fruit.id,
    getLabel: (fruit: Fruit) => fruit.name,
  })
}

import { Component } from '@angular/core'
import { Combobox } from '@hamur/ui-angular/combobox'

interface Produce {
  id: string
  label: string
  group: 'Fruits' | 'Vegetables'
}

interface ProduceGroup {
  value: string
  items: Produce[]
}

const produceData: Produce[] = [
  { id: 'fruit-apple', label: 'Apple', group: 'Fruits' },
  { id: 'fruit-banana', label: 'Banana', group: 'Fruits' },
  { id: 'fruit-mango', label: 'Mango', group: 'Fruits' },
  { id: 'fruit-kiwi', label: 'Kiwi', group: 'Fruits' },
  { id: 'fruit-grape', label: 'Grape', group: 'Fruits' },
  { id: 'fruit-orange', label: 'Orange', group: 'Fruits' },
  { id: 'fruit-strawberry', label: 'Strawberry', group: 'Fruits' },
  { id: 'fruit-watermelon', label: 'Watermelon', group: 'Fruits' },
  { id: 'veg-broccoli', label: 'Broccoli', group: 'Vegetables' },
  { id: 'veg-carrot', label: 'Carrot', group: 'Vegetables' },
  { id: 'veg-cauliflower', label: 'Cauliflower', group: 'Vegetables' },
  { id: 'veg-cucumber', label: 'Cucumber', group: 'Vegetables' },
  { id: 'veg-kale', label: 'Kale', group: 'Vegetables' },
  { id: 'veg-pepper', label: 'Bell pepper', group: 'Vegetables' },
  { id: 'veg-spinach', label: 'Spinach', group: 'Vegetables' },
  { id: 'veg-zucchini', label: 'Zucchini', group: 'Vegetables' },
]

function groupProduce(items: Produce[]): ProduceGroup[] {
  const groups: Record<string, Produce[]> = {}
  for (const item of items) (groups[item.group] ??= []).push(item)
  return ['Fruits', 'Vegetables'].map((value) => ({ value, items: groups[value] ?? [] }))
}

@Component({
  selector: 'combobox-grouped-example',
  imports: [Combobox],
  template: `
    <ng-container hamurComboboxRoot [items]="groupedProduce">
      <label class="field">
        <span class="select-label">Select produce</span>
        <div hamurComboboxInputGroup class="combobox">
          <input hamurComboboxInput class="combobox-input" placeholder="e.g. Mango" />
          <button hamurComboboxClear class="combobox-button" aria-label="Clear selection">×</button>
          <button hamurComboboxTrigger class="combobox-button" aria-label="Open popup">
            <span hamurComboboxIcon class="select-icon"></span>
          </button>
        </div>
      </label>
      <ng-template hamurComboboxPortal>
        <div hamurComboboxPositioner class="select-positioner" [sideOffset]="6">
          <div hamurComboboxPopup class="select-popup combobox-popup">
            <div hamurComboboxEmpty class="combobox-empty">No produce found.</div>
            <div hamurComboboxList class="select-list">
              <ng-template hamurComboboxCollection let-group>
                <div hamurComboboxGroup [items]="group.items" class="select-group">
                  <div hamurComboboxGroupLabel class="select-group-label">{{ group.value }}</div>
                  <ng-template hamurComboboxCollection let-item>
                    <div hamurComboboxItem [value]="item" class="select-item">
                      <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                      <span class="select-item-text">{{ item.label }}</span>
                    </div>
                  </ng-template>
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
  groupedProduce = groupProduce(produceData)
}

import { Component } from '@angular/core'
import { Combobox } from '@hamur/ui-angular/combobox'

@Component({
  selector: 'combobox-example',
  imports: [Combobox],
  template: `
    <ng-container hamurComboboxRoot [items]="fruits">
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
              <ng-template hamurComboboxCollection let-fruit>
                <div hamurComboboxItem [value]="fruit" class="select-item">
                  <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                  <span class="select-item-text">{{ fruit }}</span>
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
  fruits = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango', 'Orange', 'Peach', 'Pear']
}

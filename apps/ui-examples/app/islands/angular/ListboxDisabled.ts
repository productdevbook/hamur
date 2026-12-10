import { Component } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-disabled-example',
  imports: [Listbox],
  template: `
    <div class="stack">
      <div class="field">
        <div id="listbox-shipping-label" class="listbox-label">Shipping (disabled)</div>
        <div
          hamurListboxRoot
          class="listbox"
          disabled
          defaultValue="standard"
          aria-labelledby="listbox-shipping-label"
        >
          @for (item of shipping; track item.value) {
            <div hamurListboxItem [value]="item.value" class="listbox-item">
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ item.label }}</div>
            </div>
          }
        </div>
      </div>
      <div class="field">
        <div id="listbox-day-label" class="listbox-label">Delivery day</div>
        <div hamurListboxRoot class="listbox" aria-labelledby="listbox-day-label">
          @for (item of days; track item.value) {
            <div
              hamurListboxItem
              [value]="item.value"
              [disabled]="item.disabled"
              class="listbox-item"
            >
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ item.label }}</div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  shipping = [
    { value: 'standard', label: 'Standard' },
    { value: 'express', label: 'Express' },
    { value: 'overnight', label: 'Overnight' },
  ]
  days = [
    { value: 'monday', label: 'Monday', disabled: false },
    { value: 'tuesday', label: 'Tuesday', disabled: false },
    { value: 'saturday', label: 'Saturday', disabled: true },
    { value: 'sunday', label: 'Sunday', disabled: true },
  ]
}

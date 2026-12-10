import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-controlled-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-controlled-label" class="listbox-label">Fruit</div>
      <div
        hamurListboxRoot
        class="listbox"
        aria-labelledby="listbox-controlled-label"
        [value]="value()"
        (valueChange)="value.set($event.value); reason.set($event.details.reason)"
      >
        @for (fruit of fruits; track fruit.value) {
          <div hamurListboxItem [value]="fruit.value" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ fruit.label }}</div>
          </div>
        }
      </div>
      <button class="button" type="button" (click)="value.set('mango')">Pick Mango</button>
      <p class="muted">Value: {{ value() }}. Last reason: {{ reason() }}</p>
    </div>
  `,
})
export default class Example {
  fruits = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'mango', label: 'Mango' },
  ]
  value = signal('banana')
  reason = signal('none')
}

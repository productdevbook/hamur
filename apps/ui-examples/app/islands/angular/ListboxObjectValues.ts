import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

interface Method {
  id: string
  name: string
  days: string
}

const methods: Method[] = [
  { id: 'standard', name: 'Standard', days: '5 to 7 days' },
  { id: 'express', name: 'Express', days: '2 days' },
  { id: 'overnight', name: 'Overnight', days: 'Next day' },
]

@Component({
  selector: 'listbox-object-values-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-method-label" class="listbox-label">Shipping method</div>
      <div
        hamurListboxRoot
        class="listbox"
        name="shipping"
        aria-labelledby="listbox-method-label"
        [value]="value()"
        [isItemEqualToValue]="isItemEqualToValue"
        [itemToStringValue]="itemToStringValue"
        (valueChange)="value.set($event.value)"
      >
        @for (method of methods; track method.id) {
          <div hamurListboxItem [value]="method" [label]="method.name" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">
              {{ method.name }} <span class="muted">{{ method.days }}</span>
            </div>
          </div>
        }
      </div>
      <p class="muted">Value: {{ value().name }}. Submits shipping={{ value().id }}</p>
    </div>
  `,
})
export default class Example {
  methods = methods
  // A copy, not the item itself: isItemEqualToValue matches it by id.
  value = signal<Method>({ ...methods[1] })
  isItemEqualToValue = (item: Method, current: Method) => item.id === current.id
  itemToStringValue = (item: Method) => item.id
}

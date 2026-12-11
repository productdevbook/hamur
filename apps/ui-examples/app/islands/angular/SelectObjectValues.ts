import { Component } from '@angular/core'
import { Select } from '@hamur/ui-angular/select'

interface ShippingMethod {
  id: string
  name: string
  duration: string
  price: string
}

@Component({
  selector: 'select-object-values-example',
  imports: [Select],
  template: `
    <ng-container
      hamurSelectRoot
      [defaultValue]="shippingMethods[0]"
      [itemToStringValue]="itemToStringValue"
    >
      <div class="field">
        <div hamurSelectLabel class="select-label">Shipping method</div>
        <button hamurSelectTrigger class="select select-tall">
          <span hamurSelectValue #value="hamurSelectValue" class="select-value">
            @if (value.state().value; as method) {
              <span class="select-value-text">
                <span>{{ method.name }}</span>
                <span class="select-value-secondary">
                  {{ method.duration }} ({{ method.price }})
                </span>
              </span>
            }
          </span>
          <span hamurSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurSelectPortal>
        <div hamurSelectPositioner class="select-positioner" [sideOffset]="6">
          <div hamurSelectPopup class="select-popup">
            <div hamurSelectScrollUpArrow class="select-scroll-arrow"></div>
            <div hamurSelectList class="select-list">
              @for (method of shippingMethods; track method.id) {
                <div hamurSelectItem [value]="method" class="select-item">
                  <span hamurSelectItemIndicator class="select-item-indicator">✓</span>
                  <div hamurSelectItemText class="select-item-text select-value-text">
                    <span>{{ method.name }}</span>
                    <span class="select-value-secondary">
                      {{ method.duration }} ({{ method.price }})
                    </span>
                  </div>
                </div>
              }
            </div>
            <div hamurSelectScrollDownArrow class="select-scroll-arrow"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  shippingMethods: ShippingMethod[] = [
    { id: 'standard', name: 'Standard', duration: 'Delivers in 4-6 business days', price: '$4.99' },
    { id: 'express', name: 'Express', duration: 'Delivers in 2-3 business days', price: '$9.99' },
    { id: 'overnight', name: 'Overnight', duration: 'Delivers next business day', price: '$19.99' },
  ]
  itemToStringValue = (item: ShippingMethod) => item.id
}

import { Component, signal } from '@angular/core'
import { NumberField } from '@hamur/ui-angular/number-field'

@Component({
  selector: 'number-field-example',
  imports: [NumberField],
  template: `
    <div class="stack">
      <div
        hamurNumberFieldRoot
        class="stack"
        [defaultValue]="2"
        [min]="1"
        [max]="10"
        (valueChange)="quantity.set($event.value)"
      >
        <span hamurNumberFieldScrubArea class="scrub">
          <span>Quantity</span>
          <span hamurNumberFieldScrubAreaCursor class="scrub-cursor">↔</span>
        </span>
        <div hamurNumberFieldGroup class="nf-group">
          <button hamurNumberFieldDecrement class="button" aria-label="Decrease">−</button>
          <input hamurNumberFieldInput class="input nf-input" aria-label="Quantity" />
          <button hamurNumberFieldIncrement class="button" aria-label="Increase">+</button>
        </div>
      </div>
      <p class="muted">Quantity is {{ quantity() ?? 'empty' }}</p>
      <div
        hamurNumberFieldRoot
        [defaultValue]="19.99"
        [step]="0.5"
        locale="en-US"
        [format]="{ style: 'currency', currency: 'USD' }"
      >
        <div hamurNumberFieldGroup class="nf-group">
          <button hamurNumberFieldDecrement class="button" aria-label="Lower the price">−</button>
          <input hamurNumberFieldInput class="input nf-input" aria-label="Price" />
          <button hamurNumberFieldIncrement class="button" aria-label="Raise the price">+</button>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  quantity = signal<number | null>(2)
}

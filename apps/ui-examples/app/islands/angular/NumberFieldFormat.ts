import { Component } from '@angular/core'
import { NumberField } from '@hamur/ui-angular/number-field'

@Component({
  selector: 'number-field-format-example',
  imports: [NumberField],
  template: `
    <div class="stack">
      <div
        hamurNumberFieldRoot
        class="field"
        [defaultValue]="21"
        [min]="-20"
        [max]="45"
        [step]="0.5"
        locale="en-US"
        [format]="{ style: 'unit', unit: 'celsius' }"
      >
        <span class="nf-label">Temperature</span>
        <div hamurNumberFieldGroup class="nf-group">
          <button hamurNumberFieldDecrement class="button" aria-label="Decrease temperature">
            −
          </button>
          <input hamurNumberFieldInput class="input nf-input" aria-label="Temperature" />
          <button hamurNumberFieldIncrement class="button" aria-label="Increase temperature">
            +
          </button>
        </div>
      </div>
      <div
        hamurNumberFieldRoot
        class="field"
        [defaultValue]="0.15"
        [min]="0"
        [max]="1"
        [step]="0.01"
        locale="en-US"
        [format]="{ style: 'percent' }"
      >
        <span class="nf-label">Discount</span>
        <div hamurNumberFieldGroup class="nf-group">
          <button hamurNumberFieldDecrement class="button" aria-label="Decrease discount">−</button>
          <input hamurNumberFieldInput class="input nf-input" aria-label="Discount" />
          <button hamurNumberFieldIncrement class="button" aria-label="Increase discount">+</button>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}

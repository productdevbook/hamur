import { Component, signal } from '@angular/core'
import { NumberField } from '@hamur/ui-angular/number-field'

@Component({
  selector: 'number-field-steps-example',
  imports: [NumberField],
  template: `
    <div class="stack">
      <div
        hamurNumberFieldRoot
        class="field"
        [defaultValue]="40"
        [min]="0"
        [max]="100"
        [step]="5"
        [smallStep]="1"
        [largeStep]="25"
        locale="en-US"
        [snapOnStep]="true"
        (valueChange)="volume.set($event.value)"
      >
        <span class="nf-label">Volume</span>
        <div hamurNumberFieldGroup class="nf-group">
          <button hamurNumberFieldDecrement class="button" aria-label="Decrease volume">−</button>
          <input hamurNumberFieldInput class="input nf-input" aria-label="Volume" />
          <button hamurNumberFieldIncrement class="button" aria-label="Increase volume">+</button>
        </div>
      </div>
      <p class="muted">
        Arrows step by 5, Alt by 1 and Shift by 25. Each step lands on a multiple of its own size.
      </p>
      <p class="muted">Volume is {{ volume() ?? 'empty' }}</p>
    </div>
  `,
})
export default class Example {
  volume = signal<number | null>(40)
}

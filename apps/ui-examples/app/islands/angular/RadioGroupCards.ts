import { Component, signal } from '@angular/core'
import { Radio } from '@hamur/ui-angular/radio'
import { RadioGroup } from '@hamur/ui-angular/radio-group'

@Component({
  selector: 'radio-group-cards-example',
  imports: [Radio, RadioGroup],
  template: `
    <div class="stack">
      <div
        hamurRadioGroup
        class="stack"
        aria-label="Delivery speed"
        [value]="delivery()"
        (valueChange)="delivery.set($event.value)"
      >
        @for (option of options; track option.value) {
          <label class="radio-card">
            <span
              hamurRadioRoot
              class="radio"
              [value]="option.value"
              [attr.aria-label]="option.title"
            >
              <span hamurRadioIndicator class="radio-indicator"></span>
            </span>
            <span class="radio-card-text">
              <span class="radio-card-title">{{ option.title }}</span>
              <span class="muted">{{ option.detail }}</span>
            </span>
          </label>
        }
      </div>
      <p class="muted">Delivery: {{ delivery() }}</p>
    </div>
  `,
})
export default class Example {
  options = [
    { value: 'standard', title: 'Standard', detail: '5 to 7 days · Free' },
    { value: 'express', title: 'Express', detail: '2 days · $9' },
    { value: 'overnight', title: 'Overnight', detail: 'Next morning · $24' },
  ]
  delivery = signal('standard')
}

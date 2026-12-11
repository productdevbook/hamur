import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'
import { Radio } from '@hamur/ui-angular/radio'
import { RadioGroup } from '@hamur/ui-angular/radio-group'

@Component({
  selector: 'radio-group-example',
  imports: [Checkbox, Radio, RadioGroup],
  template: `
    <div class="stack">
      <div
        hamurRadioGroup
        class="stack"
        name="plan"
        [value]="plan()"
        [readOnly]="locked()"
        (valueChange)="plan.set($event.value)"
      >
        @for (name of plans; track name) {
          <label class="row">
            <span hamurRadioRoot class="radio" [value]="name">
              <span hamurRadioIndicator class="radio-indicator"></span>
            </span>
            {{ name }}
          </label>
        }
      </div>
      <label class="row">
        <span hamurCheckboxRoot class="checkbox" (checkedChange)="locked.set($event.checked)">
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Lock the choice
      </label>
      <p class="muted">Plan: {{ plan() }}</p>
    </div>
  `,
})
export default class Example {
  plans = ['free', 'pro', 'team']
  plan = signal('pro')
  locked = signal(false)
}

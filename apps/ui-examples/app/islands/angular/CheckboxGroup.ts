import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'
import { CheckboxGroup } from '@hamur/ui-angular/checkbox-group'

@Component({
  selector: 'checkbox-group-example',
  imports: [Checkbox, CheckboxGroup],
  template: `
    <div class="stack">
      <div
        hamurCheckboxGroup
        class="stack"
        [allValues]="fruits"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <label class="row">
          <span hamurCheckboxRoot class="checkbox" parent>
            <span hamurCheckboxIndicator class="checkbox-indicator"
              ><span class="checkbox-check">✓</span><span class="checkbox-dash">–</span></span
            >
          </span>
          All fruit
        </label>
        @for (fruit of fruits; track fruit) {
          <label class="row nested">
            <span hamurCheckboxRoot class="checkbox" [value]="fruit">
              <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
            </span>
            {{ fruit }}
          </label>
        }
      </div>
      <p class="muted">Selected: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  fruits = ['apple', 'banana', 'cherry']
  value = signal(['banana'])
}

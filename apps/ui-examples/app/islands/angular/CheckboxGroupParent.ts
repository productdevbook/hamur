import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'
import { CheckboxGroup } from '@hamur/ui-angular/checkbox-group'

@Component({
  selector: 'checkbox-group-parent-example',
  imports: [Checkbox, CheckboxGroup],
  template: `
    <div
      hamurCheckboxGroup
      aria-labelledby="apples-caption"
      class="checkbox-tree"
      [allValues]="allValues"
      [value]="value()"
      (valueChange)="value.set($event.value)"
    >
      <label class="row" id="apples-caption">
        <span hamurCheckboxRoot class="checkbox" parent>
          <span hamurCheckboxIndicator class="checkbox-indicator">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </span>
        </span>
        Apples
      </label>
      @for (apple of apples; track apple.value) {
        <label class="row nested">
          <span hamurCheckboxRoot class="checkbox" [value]="apple.value">
            <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
          </span>
          {{ apple.label }}
        </label>
      }
    </div>
  `,
})
export default class Example {
  apples = [
    { value: 'fuji-apple', label: 'Fuji' },
    { value: 'gala-apple', label: 'Gala' },
    { value: 'granny-smith-apple', label: 'Granny Smith' },
  ]
  allValues = this.apples.map((apple) => apple.value)
  value = signal<string[]>([])
}

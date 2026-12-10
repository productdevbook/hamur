import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'

@Component({
  selector: 'checkbox-example',
  imports: [Checkbox],
  template: `
    <div class="stack">
      <label class="row">
        <span hamurCheckboxRoot class="checkbox" (checkedChange)="accepted.set($event.checked)">
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Accept the terms
      </label>
      <label class="row">
        <span hamurCheckboxRoot class="checkbox" [defaultChecked]="true">
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Send me updates
      </label>
      <label class="row">
        <span hamurCheckboxRoot class="checkbox" disabled>
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Disabled
      </label>
      <p class="muted">The terms are {{ accepted() ? 'accepted' : 'not accepted' }}</p>
    </div>
  `,
})
export default class Example {
  accepted = signal(false)
}

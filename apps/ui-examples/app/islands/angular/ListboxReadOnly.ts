import { Component } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-read-only-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-plan-label" class="listbox-label">Plan</div>
      <div
        hamurListboxRoot
        class="listbox"
        readOnly
        defaultValue="pro"
        aria-labelledby="listbox-plan-label"
      >
        @for (plan of plans; track plan.value) {
          <div hamurListboxItem [value]="plan.value" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ plan.label }}</div>
          </div>
        }
      </div>
      <p class="muted">Focus moves through the plans; the value stays Pro.</p>
    </div>
  `,
})
export default class Example {
  plans = [
    { value: 'free', label: 'Free' },
    { value: 'pro', label: 'Pro' },
    { value: 'team', label: 'Team' },
  ]
}

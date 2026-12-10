import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { SearchField } from '@hamur/ui-angular/search-field'

@Component({
  selector: 'search-field-controlled-example',
  imports: [Field, SearchField],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Search packages</label>
        <div
          hamurSearchFieldRoot
          class="search-field"
          [value]="value()"
          (valueChange)="onValueChange($event.value, $event.details)"
        >
          <span hamurSearchFieldIcon class="search-field-icon">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </span>
          <input hamurSearchFieldInput class="input search-field-input" />
          <button hamurSearchFieldClear class="search-field-clear">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      </div>
      <div class="row">
        <button class="button" type="button" (click)="reset()">Reset</button>
      </div>
      <p class="muted">Value: {{ value() || '(empty)' }}</p>
      <p class="muted">Reason: {{ reason() ?? 'set by the app' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal('headless')
  reason = signal<string | null>(null)

  onValueChange(next: string, details: { reason: string }) {
    this.value.set(next)
    this.reason.set(details.reason)
  }

  reset() {
    this.value.set('headless')
    this.reason.set(null)
  }
}

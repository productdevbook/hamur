import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { SearchField } from '@hamur/ui-angular/search-field'

@Component({
  selector: 'search-field-example',
  imports: [Field, SearchField],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Search the docs</label>
        <div hamurSearchFieldRoot class="search-field" defaultValue="dialog" [onSearch]="onSearch">
          <span hamurSearchFieldIcon class="search-field-icon">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </span>
          <input
            hamurSearchFieldInput
            class="input search-field-input"
            placeholder="Components, hooks, guides"
          />
          <button hamurSearchFieldClear class="search-field-clear">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        <p hamurFieldDescription class="muted">Enter searches; Escape clears.</p>
      </div>
      <p class="muted">
        {{ searched() === null ? 'No search yet' : 'Last search: ' + (searched() || '(empty)') }}
      </p>
    </div>
  `,
})
export default class Example {
  searched = signal<string | null>(null)
  onSearch = (value: string) => this.searched.set(value)
}

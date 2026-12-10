import { Component, computed, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { SearchField } from '@hamur/ui-angular/search-field'

const COUNTRIES = ['Argentina', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Japan', 'Kenya']

@Component({
  selector: 'search-field-filter-example',
  imports: [Field, SearchField],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Filter countries</label>
        <div
          hamurSearchFieldRoot
          class="search-field"
          [value]="query()"
          (valueChange)="query.set($event.value)"
        >
          <span hamurSearchFieldIcon class="search-field-icon">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </span>
          <input hamurSearchFieldInput class="input search-field-input" placeholder="Type a name" />
          <button hamurSearchFieldClear class="search-field-clear">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      </div>
      <p class="muted">{{ matches().length }} of {{ countries.length }} countries</p>
      <ul class="search-field-list">
        @for (country of matches(); track country) {
          <li>{{ country }}</li>
        }
      </ul>
    </div>
  `,
})
export default class Example {
  countries = COUNTRIES
  query = signal('')
  matches = computed(() =>
    COUNTRIES.filter((country) =>
      country.toLowerCase().includes(this.query().trim().toLowerCase()),
    ),
  )
}

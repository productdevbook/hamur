import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SearchField } from '@hamur/ui-angular/search-field'

@Component({
  selector: 'search-field-form-example',
  imports: [Field, Form, SearchField],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="query" class="field">
        <label hamurFieldLabel>Search the catalogue</label>
        <div hamurSearchFieldRoot class="search-field">
          <span hamurSearchFieldIcon class="search-field-icon">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </span>
          <input
            hamurSearchFieldInput
            class="input search-field-input"
            placeholder="Lamps, chairs, rugs"
          />
          <button hamurSearchFieldClear class="search-field-clear">
            <svg class="search-field-svg" viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        <p hamurFieldDescription class="muted">Enter submits the form.</p>
      </div>
      <div class="row">
        <button class="button" type="submit">Search</button>
        <button class="button" type="reset">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

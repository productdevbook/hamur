import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { DateTimeField } from '@hamur/ui-angular/date-time-field'

@Component({
  selector: 'date-time-field-form-example',
  imports: [Form, Field, DateTimeField],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="starts" class="field">
        <label hamurFieldLabel>Starts at</label>
        <div hamurDateTimeFieldRoot class="date-field" locale="en-US" today="2026-11-07" required>
          <div hamurDateTimeFieldInput class="date-field-input"></div>
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Save</button>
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

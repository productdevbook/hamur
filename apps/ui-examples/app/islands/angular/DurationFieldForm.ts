import { Component, signal } from '@angular/core'
import { DurationField } from '@hamur/ui-angular/duration-field'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'duration-field-form-example',
  imports: [Form, Field, DurationField],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="shift" class="field">
        <label hamurFieldLabel>Shift length (at most 12 hours)</label>
        <div hamurDurationFieldRoot class="duration-box" max="PT12H" required>
          <div hamurDurationFieldInput class="duration-box-input"></div>
        </div>
        <div hamurFieldError class="duration-error"></div>
      </div>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="duration-result">{{ submitted() }}</pre>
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

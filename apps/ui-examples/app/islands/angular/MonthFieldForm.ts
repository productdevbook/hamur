import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { MonthField } from '@hamur/ui-angular/month-field'

@Component({
  selector: 'month-field-form-example',
  imports: [Form, Field, MonthField],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="expiry" class="field">
        <label hamurFieldLabel>Card expiry</label>
        <div hamurMonthFieldRoot class="date-field" locale="en-US" today="2026-11-07" required>
          <div hamurMonthFieldInput class="date-field-input"></div>
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Pay</button>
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

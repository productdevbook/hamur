import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { MaskedInput } from '@hamur/ui-angular/masked-input'

@Component({
  selector: 'masked-input-form-example',
  imports: [Field, Form, MaskedInput],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="phone" class="field">
        <label hamurFieldLabel>Phone number</label>
        <div
          hamurMaskedInputRoot
          class="masked-input"
          mask="(999) 999-9999"
          defaultValue="2125550123"
          required
        >
          <input
            hamurMaskedInputInput
            class="input masked-input-input"
            autocomplete="tel-national"
          />
          <span hamurMaskedInputGuide class="masked-input-guide"></span>
        </div>
        <p hamurFieldDescription class="muted">10 digits, area code first.</p>
        <div hamurFieldError class="error" match="valueMissing">Enter a phone number.</div>
        <div hamurFieldError class="error" match="patternMismatch">Enter all 10 digits.</div>
      </div>
      <div class="row">
        <button class="button" type="submit">Send</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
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

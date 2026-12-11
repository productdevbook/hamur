import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'field-example',
  imports: [Field],
  template: `
    <div hamurFieldRoot name="email" class="field" validationMode="onBlur">
      <label hamurFieldLabel>Email</label>
      <input hamurFieldControl class="input" type="email" required placeholder="name@example.com" />
      <p hamurFieldDescription class="muted">We never share your address.</p>
      <div hamurFieldError class="error"></div>
    </div>
  `,
})
export default class Example {}

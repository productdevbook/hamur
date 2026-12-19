import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'

const taken = ['ada', 'grace', 'linus']

@Component({
  selector: 'field-async-validation-example',
  imports: [Field],
  template: `
    <div
      hamurFieldRoot
      name="username"
      class="field"
      validationMode="onChange"
      [validationDebounceTime]="200"
      [validate]="checkUsername"
    >
      <label hamurFieldLabel>Username</label>
      <input hamurFieldControl class="input" autocomplete="username" />
      <p hamurFieldDescription class="muted">
        At least 3 characters. ada, grace and linus are taken.
      </p>
      <div hamurFieldError class="error"></div>
    </div>
  `,
})
export default class Example {
  checkUsername = async (value: unknown) => {
    const name = String(value ?? '')
      .trim()
      .toLowerCase()
    if (name.length === 0) return null
    if (name.length < 3) return 'Use at least 3 characters.'
    await new Promise((resolve) => setTimeout(resolve, 300))
    return taken.includes(name) ? `"${name}" is taken. Try another name.` : null
  }
}

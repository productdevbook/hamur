import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'form-action-example',
  imports: [Button, Form, Field],
  template: `
    <form hamurForm class="stack" [errors]="serverErrors()" (formSubmit)="submit($event.values)">
      <div hamurFieldRoot name="username" class="field">
        <label hamurFieldLabel>Username</label>
        <input
          hamurFieldControl
          class="input"
          type="text"
          autocomplete="username"
          required
          defaultValue="admin"
          placeholder="e.g. alice132"
        />
        <div hamurFieldError class="error"></div>
      </div>
      <button hamurButton class="button" type="submit" [disabled]="loading()" focusableWhenDisabled>
        Submit
      </button>
    </form>
  `,
})
export default class Example {
  serverErrors = signal<Record<string, string>>({})
  loading = signal(false)

  async submit(values: Record<string, unknown>) {
    this.loading.set(true)
    this.serverErrors.set((await submitForm(values)).serverErrors ?? {})
    this.loading.set(false)
  }
}

// The server's answer, mimicked: a delay, then an error for some names.
async function submitForm(values: Record<string, unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  const username = values.username as string
  if (username === 'admin') {
    return { serverErrors: { username: "'admin' is reserved for system use" } }
  }
  // 50% chance the username is taken.
  if (Math.random() > 0.5) {
    return { serverErrors: { username: `${username} is unavailable` } }
  }
  return {}
}

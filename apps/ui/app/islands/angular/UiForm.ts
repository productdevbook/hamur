import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@hamur/ui/angular/form/form'
import { Input } from '@hamur/ui/angular/input/input'

// Stands in for a server action: "admin" is taken.
async function register(username: string): Promise<Record<string, string>> {
  return username === 'admin' ? { username: 'That username is taken.' } : {}
}

@Component({
  selector: 'ui-form-demo',
  imports: [Button, Form, FormDescription, FormField, FormItem, FormLabel, FormMessage, Input],
  template: `
    <form
      uiForm
      class="flex w-72 flex-col gap-4"
      [errors]="errors()"
      (formSubmit)="submit($event.values)"
    >
      <div uiFormField uiFormItem name="username" [validate]="validate">
        <label uiFormLabel>Username</label>
        <input uiInput placeholder="admin" />
        <p uiFormDescription>Your public display name.</p>
        <div uiFormMessage></div>
      </div>
      <button uiButton type="submit" class="self-start">Create account</button>
    </form>
  `,
})
export default class Example {
  readonly errors = signal<Record<string, string>>({})
  readonly validate = (value: unknown) =>
    String(value ?? '').length < 3 ? 'Use at least 3 characters.' : null

  async submit(values: Record<string, unknown>) {
    this.errors.set(await register(String(values['username'])))
  }
}

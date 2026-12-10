import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

// The checks of a schema library such as Zod, with its flattened field errors:
// z.object({ name: z.string().min(1), age: z.coerce.number().positive() })
function fieldErrors(values: Record<string, unknown>) {
  const errors: Record<string, string[]> = {}
  if (String(values.name ?? '').length < 1) errors.name = ['Name is required']
  const age = Number(values.age)
  if (Number.isNaN(age)) errors.age = ['Age must be a number']
  else if (!(age > 0)) errors.age = ['Age must be a positive number']
  return errors
}

async function submitForm(values: Record<string, unknown>) {
  return { errors: fieldErrors(values) }
}

@Component({
  selector: 'form-zod-example',
  imports: [Button, Form, Field],
  template: `
    <form hamurForm class="stack" [errors]="errors()" (formSubmit)="submit($event.values)">
      <div hamurFieldRoot name="name" class="field">
        <label hamurFieldLabel>Name</label>
        <input hamurFieldControl class="input" placeholder="Enter name" />
        <div hamurFieldError class="error"></div>
      </div>
      <div hamurFieldRoot name="age" class="field">
        <label hamurFieldLabel>Age</label>
        <input hamurFieldControl class="input" placeholder="Enter age" />
        <div hamurFieldError class="error"></div>
      </div>
      <button hamurButton class="button" type="submit">Submit</button>
    </form>
  `,
})
export default class Example {
  errors = signal<Record<string, string[]>>({})

  async submit(values: Record<string, unknown>) {
    const response = await submitForm(values)
    this.errors.set(response.errors)
  }
}

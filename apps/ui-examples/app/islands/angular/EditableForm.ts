import { Component, signal } from '@angular/core'
import { Editable } from '@hamur/ui-angular/editable'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

const USERNAME = /^[a-z0-9-]+$/

@Component({
  selector: 'editable-form-example',
  imports: [Editable, Field, Form],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="username" class="field">
        <label hamurFieldLabel>Username</label>
        <div
          hamurEditableRoot
          class="editable"
          [value]="username()"
          required
          placeholder="Choose a username"
          (valueChange)="onValueChange($event.value, $event.details)"
        >
          <span hamurEditablePreview class="editable-preview"></span>
          <input hamurEditableInput class="editable-input" />
        </div>
        <p hamurFieldDescription class="muted">Lowercase letters, digits and hyphens.</p>
        @if (refused()) {
          <p class="error">{{ refused() }}</p>
        }
        <div hamurFieldError class="error" match="valueMissing">Choose a username.</div>
      </div>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  username = signal('')
  refused = signal('')
  submitted = signal('')

  onValueChange(next: string, details: { cancel: () => void }) {
    if (!USERNAME.test(next)) {
      details.cancel()
      this.refused.set('Use lowercase letters, digits and hyphens.')
      return
    }
    this.username.set(next)
    this.refused.set('')
  }

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

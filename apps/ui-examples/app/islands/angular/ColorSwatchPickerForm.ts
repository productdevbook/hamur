import { Component, signal } from '@angular/core'
import { ColorSwatchPicker } from '@hamur/ui-angular/color-swatch-picker'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'color-swatch-picker-form-example',
  imports: [Form, Field, ColorSwatchPicker],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="accent" class="field">
        <label hamurFieldLabel>Accent token</label>
        <div hamurColorSwatchPickerRoot class="color-swatch-picker" required>
          @for (t of tokens; track t.value) {
            <span
              hamurColorSwatchPickerItem
              [value]="t.value"
              [attr.aria-label]="t.name"
              class="color-swatch-picker-item"
            ></span>
          }
        </div>
        <p hamurFieldDescription class="muted">Buttons and links use this token.</p>
        <div hamurFieldError class="error" match="valueMissing">
          Choose an accent token before you save.
        </div>
      </div>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  tokens = [
    { name: 'Danger', value: '#e5484d' },
    { name: 'Warning', value: '#f76b15' },
    { name: 'Caution', value: '#ffc53d' },
    { name: 'Success', value: '#46a758' },
    { name: 'Info', value: '#0090ff' },
    { name: 'Brand', value: '#8e4ec6' },
  ]
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

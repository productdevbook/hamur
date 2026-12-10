import { Component, signal } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-angular/color-swatch-picker'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'color-picker-form-example',
  imports: [Form, Field, ColorPicker, ColorSwatchPicker],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="brand" class="field">
        <label hamurFieldLabel>Brand color</label>
        <div hamurColorPickerRoot class="color-picker" required>
          <input hamurColorPickerInput class="input color-picker-input" placeholder="#rrggbb" />
          <div hamurColorSwatchPickerRoot class="color-swatch-picker" aria-label="Presets">
            @for (color of presets; track color) {
              <span
                hamurColorSwatchPickerItem
                [value]="color"
                class="color-swatch-picker-item"
              ></span>
            }
          </div>
        </div>
        <p hamurFieldDescription class="muted">Type a color or pick a preset.</p>
        <div hamurFieldError class="error" match="valueMissing">
          Choose a brand color before you send.
        </div>
      </div>
      <button class="button" type="submit">Send</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

import { Component, signal } from '@angular/core'
import { Radio } from '@hamur/ui-angular/radio'
import { RadioGroup } from '@hamur/ui-angular/radio-group'

@Component({
  selector: 'radio-group-form-example',
  imports: [Radio, RadioGroup],
  template: `
    <form class="stack" (submit)="onSubmit($event)">
      <div hamurRadioGroup class="stack" aria-label="T-shirt size" name="size" defaultValue="m">
        @for (size of sizes; track size.value) {
          <label class="row">
            <span
              hamurRadioRoot
              class="radio"
              [value]="size.value"
              [attr.aria-label]="size.label"
              [disabled]="size.disabled"
            >
              <span hamurRadioIndicator class="radio-indicator"></span>
            </span>
            {{ size.label }}
          </label>
        }
      </div>
      <button class="button" type="submit">Order</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  sizes = [
    { value: 's', label: 'Small', disabled: false },
    { value: 'm', label: 'Medium', disabled: false },
    { value: 'l', label: 'Large', disabled: false },
    { value: 'xl', label: 'Extra large (sold out)', disabled: true },
  ]
  submitted = signal('')

  onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

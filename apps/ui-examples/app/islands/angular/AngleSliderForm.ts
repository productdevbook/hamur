import { Component, signal } from '@angular/core'
import { AngleSlider } from '@hamur/ui-angular/angle-slider'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'angle-slider-form-example',
  imports: [Form, Field, AngleSlider],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="heading" class="field angle-slider-field">
        <label hamurFieldLabel>Heading</label>
        <div hamurAngleSliderRoot class="angle-slider" [defaultValue]="90" [step]="5">
          <div hamurAngleSliderControl class="angle-slider-control">
            <div hamurAngleSliderIndicator class="angle-slider-indicator"></div>
            <output hamurAngleSliderValue class="angle-slider-value"></output>
            <div hamurAngleSliderThumb class="slider-thumb angle-slider-thumb"></div>
          </div>
        </div>
        <p hamurFieldDescription class="muted">
          Arrows turn it by 5°, Shift and Page Up or Down by 15°.
        </p>
      </div>
      <button class="button" type="submit">Send</button>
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

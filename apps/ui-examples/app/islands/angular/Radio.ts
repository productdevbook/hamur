import { Component, signal } from '@angular/core'
import { Radio } from '@hamur/ui-angular/radio'
import { RadioGroup } from '@hamur/ui-angular/radio-group'

@Component({
  selector: 'radio-example',
  imports: [Radio, RadioGroup],
  template: `
    <div class="stack">
      <div
        hamurRadioGroup
        class="stack"
        defaultValue="medium"
        (valueChange)="size.set($event.value)"
      >
        <label class="row">
          <span hamurRadioRoot class="radio" value="small">
            <span hamurRadioIndicator class="radio-indicator"></span>
          </span>
          Small
        </label>
        <label class="row">
          <span hamurRadioRoot class="radio" value="medium">
            <span hamurRadioIndicator class="radio-indicator"></span>
          </span>
          Medium
        </label>
        <label class="row">
          <span hamurRadioRoot class="radio" value="large" disabled>
            <span hamurRadioIndicator class="radio-indicator"></span>
          </span>
          Large (sold out)
        </label>
      </div>
      <p class="muted">Size: {{ size() }}</p>
    </div>
  `,
})
export default class Example {
  size = signal('medium')
}

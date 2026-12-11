import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TextareaAutosize } from '@hamur/ui-angular/textarea-autosize'

const BIO =
  'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'

@Component({
  selector: 'textarea-autosize-controlled-example',
  imports: [Field, TextareaAutosize],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="bio" class="field">
        <label hamurFieldLabel>Bio</label>
        <textarea
          hamurTextareaAutosize
          class="textarea-autosize"
          [value]="value()"
          [minRows]="2"
          [maxRows]="8"
          maxlength="280"
          (valueChange)="setValue($event.value)"
        ></textarea>
        <p hamurFieldDescription class="muted">{{ value().length }} of 280 characters</p>
      </div>
      <div class="row">
        <button class="button" type="button" (click)="value.set(bio)">Fill</button>
        <button class="button" type="button" (click)="value.set('')">Clear</button>
      </div>
    </div>
  `,
})
export default class Example {
  bio = BIO
  value = signal('')

  setValue(next: string | number | readonly string[]) {
    this.value.set(String(next))
  }
}

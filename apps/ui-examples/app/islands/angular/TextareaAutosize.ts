import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TextareaAutosize } from '@hamur/ui-angular/textarea-autosize'

@Component({
  selector: 'textarea-autosize-example',
  imports: [Field, TextareaAutosize],
  template: `
    <div hamurFieldRoot name="message" class="field">
      <label hamurFieldLabel>Message</label>
      <textarea
        hamurTextareaAutosize
        class="textarea-autosize"
        [minRows]="2"
        [maxRows]="6"
        placeholder="Write a message"
      ></textarea>
      <p hamurFieldDescription class="muted">Grows from 2 to 6 lines, then scrolls.</p>
    </div>
  `,
})
export default class Example {}

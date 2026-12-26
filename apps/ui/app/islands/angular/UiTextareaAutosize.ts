import { Component } from '@angular/core'
import { Field, FieldDescription, FieldLabel } from '@hamur/ui/angular/field/field'
import { TextareaAutosize } from '@hamur/ui/angular/textarea-autosize/textarea-autosize'

@Component({
  selector: 'ui-textarea-autosize-demo',
  imports: [Field, FieldDescription, FieldLabel, TextareaAutosize],
  template: `
    <div uiField class="w-80 max-w-full">
      <label uiFieldLabel>Message</label>
      <textarea
        uiTextareaAutosize
        name="message"
        [minRows]="2"
        [maxRows]="6"
        [defaultValue]="message"
      ></textarea>
      <p uiFieldDescription>Grows from two to six lines.</p>
    </div>
  `,
})
export default class Example {
  readonly message = 'Hi Ada,\nthe draft is ready for review.'
}

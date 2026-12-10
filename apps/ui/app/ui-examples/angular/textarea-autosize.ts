import { Component } from '@angular/core'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field/field'
import { TextareaAutosize } from '@/components/ui/textarea-autosize/textarea-autosize'

@Component({
  selector: 'ui-textarea-autosize-demo',
  imports: [Field, FieldDescription, FieldLabel, TextareaAutosize],
  template: `
    <div uiField class="w-80">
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
export class Example {
  readonly message = 'Hi Ada,\nthe draft is ready for review.'
}

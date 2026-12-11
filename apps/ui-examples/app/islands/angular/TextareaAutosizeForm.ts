import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { TextareaAutosize } from '@hamur/ui-angular/textarea-autosize'

@Component({
  selector: 'textarea-autosize-form-example',
  imports: [Field, Form, TextareaAutosize],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="feedback" class="field">
        <label hamurFieldLabel>Feedback</label>
        <textarea
          hamurTextareaAutosize
          class="textarea-autosize"
          [defaultValue]="feedback"
          [minRows]="3"
          [maxRows]="8"
          required
        ></textarea>
        <div hamurFieldError class="error" match="valueMissing">Write some feedback.</div>
      </div>
      <div class="row">
        <button class="button" type="submit">Send</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  feedback = 'Fast checkout.\nClear prices.'
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}

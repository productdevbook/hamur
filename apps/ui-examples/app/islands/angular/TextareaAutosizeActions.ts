import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TextareaAutosize } from '@hamur/ui-angular/textarea-autosize'

const TEMPLATE = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'

@Component({
  selector: 'textarea-autosize-actions-example',
  imports: [Field, TextareaAutosize],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="report" class="field">
        <label hamurFieldLabel>Bug report</label>
        <textarea
          #textarea
          #autosize="hamurTextareaAutosize"
          hamurTextareaAutosize
          class="textarea-autosize"
          [minRows]="2"
        ></textarea>
        <p hamurFieldDescription class="muted">
          The template is written from script, so updateHeight() sizes the field for it.
        </p>
      </div>
      <div class="row">
        <button class="button" type="button" (click)="insert(textarea, autosize)">
          Insert template
        </button>
      </div>
    </div>
  `,
})
export default class Example {
  insert(textarea: HTMLTextAreaElement, autosize: TextareaAutosize) {
    textarea.value = TEMPLATE
    autosize.updateHeight()
  }
}

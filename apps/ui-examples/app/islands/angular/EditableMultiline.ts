import { Component, signal } from '@angular/core'
import { Editable } from '@hamur/ui-angular/editable'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'editable-multiline-example',
  imports: [Editable, Field],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Bio</label>
      <div
        hamurEditableRoot
        class="editable"
        [value]="bio()"
        autoResize
        placeholder="Add a bio"
        (valueChange)="bio.set($event.value)"
      >
        <span hamurEditablePreview class="editable-preview"></span>
        <textarea hamurEditableInput class="editable-input"></textarea>
      </div>
      <p hamurFieldDescription class="muted">
        Enter adds a line; Ctrl+Enter or Cmd+Enter saves and Escape cancels.
      </p>
    </div>
  `,
})
export default class Example {
  bio = signal('Mathematician and writer.\nWrote the first published program.')
}

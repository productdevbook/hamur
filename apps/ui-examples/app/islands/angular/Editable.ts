import { Component, signal } from '@angular/core'
import { Editable } from '@hamur/ui-angular/editable'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'editable-example',
  imports: [Editable, Field],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Display name</label>
      <div
        hamurEditableRoot
        class="editable"
        [value]="name()"
        placeholder="Add a display name"
        (valueChange)="name.set($event.value)"
      >
        <span hamurEditablePreview class="editable-preview"></span>
        <input hamurEditableInput class="editable-input" />
      </div>
      <p hamurFieldDescription class="muted">
        Press the name to edit it; Enter saves and Escape cancels.
      </p>
    </div>
  `,
})
export default class Example {
  name = signal('Ada Lovelace')
}

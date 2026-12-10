import { Component, signal } from '@angular/core'
import { Editable } from '@hamur/ui-angular/editable'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'editable-triggers-example',
  imports: [Editable, Field],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Project</label>
      <div
        hamurEditableRoot
        class="editable"
        [value]="title()"
        activationMode="dblclick"
        (valueChange)="title.set($event.value)"
      >
        <span hamurEditablePreview class="editable-preview"></span>
        <input hamurEditableInput class="editable-input" />
        <button hamurEditableEditTrigger class="editable-trigger">
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z" />
          </svg>
        </button>
        <button hamurEditableSubmitTrigger class="editable-trigger">
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" />
          </svg>
        </button>
        <button hamurEditableCancelTrigger class="editable-trigger">
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
      <p hamurFieldDescription class="muted">
        Double-click the title, or press Edit, to rename it.
      </p>
    </div>
  `,
})
export default class Example {
  title = signal('Quarterly report')
}

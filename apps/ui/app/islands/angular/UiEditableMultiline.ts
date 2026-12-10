import { Component } from '@angular/core'
import { Editable, EditableInput, EditablePreview } from '@hamur/ui/angular/editable/editable'

// Enter types a line break; Ctrl+Enter or Cmd+Enter saves, and the textarea grows with its text.
@Component({
  selector: 'ui-editable-multiline-demo',
  imports: [Editable, EditableInput, EditablePreview],
  template: `
    <div uiEditable [defaultValue]="bio" placeholder="Add a bio" autoResize class="w-md max-w-full">
      <span uiEditablePreview aria-label="Bio"></span>
      <textarea uiEditableInput aria-label="Bio"></textarea>
    </div>
  `,
})
export default class Example {
  readonly bio = 'Mathematician and writer.\nWrote the first published program.'
}

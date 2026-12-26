import { Component } from '@angular/core'
import {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
} from '@hamur/ui/angular/editable/editable'

// shadcn has no Editable; the Preview keeps the Input's box and the triggers are the Button's.
@Component({
  selector: 'ui-editable-demo',
  imports: [
    Editable,
    EditableCancelTrigger,
    EditableEditTrigger,
    EditableInput,
    EditablePreview,
    EditableSubmitTrigger,
  ],
  template: `
    <div uiEditable defaultValue="Ada Lovelace" placeholder="Add a display name" class="w-72 max-w-full">
      <span uiEditablePreview></span>
      <input uiEditableInput aria-label="Display name" />
      <button uiEditableEditTrigger></button>
      <button uiEditableSubmitTrigger></button>
      <button uiEditableCancelTrigger></button>
    </div>
  `,
})
export default class Example {}

import {
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableRoot,
  EditableSubmitTrigger,
} from '../../../../src/editable'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Editable = {
  Root: part(EditableRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onInputValueChange: ['inputValueChange', (event) => [event.value, event.details]],
    onEditingChange: ['editingChange', (event) => [event.editing, event.details]],
  }),
  Preview: part(EditablePreview, 'span'),
  Input: part(EditableInput, 'input'),
  EditTrigger: part(EditableEditTrigger, 'button'),
  SubmitTrigger: part(EditableSubmitTrigger, 'button'),
  CancelTrigger: part(EditableCancelTrigger, 'button'),
}

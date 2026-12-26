import {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
} from '@hamur/ui/solid/editable'

// shadcn has no Editable; the Preview keeps the Input's box and the triggers are the Button's.
export default function EditableDemo() {
  return (
    <Editable defaultValue="Ada Lovelace" placeholder="Add a display name" class="w-72 max-w-full">
      <EditablePreview />
      <EditableInput aria-label="Display name" />
      <EditableEditTrigger />
      <EditableSubmitTrigger />
      <EditableCancelTrigger />
    </Editable>
  )
}

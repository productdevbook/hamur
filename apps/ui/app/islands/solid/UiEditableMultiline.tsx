import { Editable, EditableInput, EditablePreview } from '@hamur/ui/solid/editable'

// Enter types a line break; Ctrl+Enter or Cmd+Enter saves, and the textarea grows with its text.
export default function EditableMultilineDemo() {
  return (
    <Editable
      defaultValue={'Mathematician and writer.\nWrote the first published program.'}
      placeholder="Add a bio"
      autoResize
      class="w-md max-w-full"
    >
      <EditablePreview aria-label="Bio" />
      <EditableInput
        aria-label="Bio"
        render={(props: Record<string, unknown>) => <textarea {...props} />}
      />
    </Editable>
  )
}

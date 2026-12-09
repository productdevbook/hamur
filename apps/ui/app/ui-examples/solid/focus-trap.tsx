import { createSignal, Show } from 'solid-js'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { FocusTrap } from '@/components/ui/focus-trap'
import { Input } from '@/components/ui/input'

// shadcn has no Focus Trap; the panel is a bordered box around the Field and the Buttons.
export default function FocusTrapDemo() {
  const [open, setOpen] = createSignal(false)
  return (
    <div class="flex w-80 max-w-full flex-col items-start gap-4">
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open panel
      </Button>
      <Show when={open()}>
        <FocusTrap
          role="group"
          aria-label="Quick note"
          class="flex w-full flex-col gap-4 rounded-lg border p-4"
          onActiveChange={(active: boolean) => {
            if (!active) setOpen(false)
          }}
        >
          <Field>
            <FieldLabel>Title</FieldLabel>
            <Input />
          </Field>
          <div class="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Save</Button>
          </div>
        </FocusTrap>
      </Show>
    </div>
  )
}

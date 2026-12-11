import { useState } from 'react'
import { Button } from '@hamur/ui/react/button'
import { Field, FieldLabel } from '@hamur/ui/react/field'
import { FocusTrap } from '@hamur/ui/react/focus-trap'
import { Input } from '@hamur/ui/react/input'

// shadcn has no Focus Trap; the panel is a bordered box around the Field and the Buttons.
export default function FocusTrapDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex w-80 max-w-full flex-col items-start gap-4">
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open panel
      </Button>
      {open ? (
        <FocusTrap
          role="group"
          aria-label="Quick note"
          className="flex w-full flex-col gap-4 rounded-lg border p-4"
          onActiveChange={(active) => {
            if (!active) setOpen(false)
          }}
        >
          <Field>
            <FieldLabel>Title</FieldLabel>
            <Input />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Save</Button>
          </div>
        </FocusTrap>
      ) : null}
    </div>
  )
}

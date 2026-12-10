import { Component, signal } from '@angular/core'
import { Button } from '@/components/ui/button/button'
import { Field, FieldLabel } from '@/components/ui/field/field'
import { FocusTrap } from '@/components/ui/focus-trap/focus-trap'
import { Input } from '@/components/ui/input/input'

// shadcn has no Focus Trap; the panel is a bordered box around the Field and the Buttons.
@Component({
  selector: 'ui-focus-trap-demo',
  imports: [Button, Field, FieldLabel, FocusTrap, Input],
  template: `
    <div class="flex w-80 max-w-full flex-col items-start gap-4">
      <button uiButton variant="outline" (click)="open.set(true)">Open panel</button>
      @if (open()) {
        <div
          uiFocusTrap
          role="group"
          aria-label="Quick note"
          class="flex w-full flex-col gap-4 rounded-lg border p-4"
          (activeChange)="$event.active || open.set(false)"
        >
          <div uiField>
            <label uiFieldLabel>Title</label>
            <input uiInput />
          </div>
          <div class="flex justify-end gap-2">
            <button uiButton variant="outline" (click)="open.set(false)">Cancel</button>
            <button uiButton (click)="open.set(false)">Save</button>
          </div>
        </div>
      }
    </div>
  `,
})
export class Example {
  open = signal(false)
}

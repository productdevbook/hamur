import { Component } from '@angular/core'
import { PopoverPortal } from '@hamur/ui-angular/popover'
import { Button } from '@/components/ui/button/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field/field'
import { Input } from '@/components/ui/input/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover/popover'

const dimensions = [
  { id: 'width', label: 'Width', value: '100%' },
  { id: 'max-width', label: 'Max. width', value: '300px' },
  { id: 'height', label: 'Height', value: '25px' },
  { id: 'max-height', label: 'Max. height', value: 'none' },
]

@Component({
  selector: 'ui-popover-demo',
  imports: [
    Button,
    Field,
    FieldGroup,
    FieldLabel,
    Input,
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverPortal,
    PopoverTitle,
    PopoverTrigger,
  ],
  template: `
    <ng-container uiPopover>
      <button uiPopoverTrigger uiButton variant="outline">Open popover</button>
      <ng-template hamurPopoverPortal>
        <div uiPopoverContent class="w-80">
          <div uiPopoverHeader>
            <h2 uiPopoverTitle>Dimensions</h2>
            <p uiPopoverDescription>Set the dimensions for the layer.</p>
          </div>
          <div uiFieldGroup class="gap-4">
            @for (dimension of dimensions; track dimension.id) {
              <div uiField orientation="horizontal">
                <label uiFieldLabel class="w-1/2">{{ dimension.label }}</label>
                <input uiInput [value]="dimension.value" class="h-8" />
              </div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class Example {
  readonly dimensions = dimensions
}

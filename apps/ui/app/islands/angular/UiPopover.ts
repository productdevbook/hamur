import { Component } from '@angular/core'
import { PopoverPortal } from '@hamur/ui-angular/popover'
import { Button } from '@hamur/ui/angular/button/button'
import { Field, FieldGroup, FieldLabel } from '@hamur/ui/angular/field/field'
import { Input } from '@hamur/ui/angular/input/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@hamur/ui/angular/popover/popover'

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
export default class Example {
  readonly dimensions = dimensions
}

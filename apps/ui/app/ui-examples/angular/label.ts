import { Component } from '@angular/core'
import { Checkbox } from '@/components/ui/checkbox/checkbox'
import { Label } from '@/components/ui/label/label'

@Component({
  selector: 'ui-label-demo',
  imports: [Checkbox, Label],
  template: `
    <div class="flex items-center gap-2">
      <span uiCheckbox id="label-demo-terms"></span>
      <label uiLabel for="label-demo-terms">Accept terms and conditions</label>
    </div>
  `,
})
export class Example {}

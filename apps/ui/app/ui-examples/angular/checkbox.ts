import { Component } from '@angular/core'
import { Checkbox } from '@/components/ui/checkbox/checkbox'
import { Label } from '@/components/ui/label/label'

@Component({
  selector: 'ui-checkbox-demo',
  imports: [Checkbox, Label],
  template: `
    <div class="flex items-center gap-2">
      <span uiCheckbox id="terms"></span>
      <label uiLabel for="terms">Accept the terms</label>
    </div>
  `,
})
export class Example {}

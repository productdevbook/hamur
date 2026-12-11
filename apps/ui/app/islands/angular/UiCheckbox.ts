import { Component } from '@angular/core'
import { Checkbox } from '@hamur/ui/angular/checkbox/checkbox'
import { Label } from '@hamur/ui/angular/label/label'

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
export default class Example {}

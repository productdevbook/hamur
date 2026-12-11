import { Component } from '@angular/core'
import { Checkbox } from '@hamur/ui/angular/checkbox/checkbox'
import { Label } from '@hamur/ui/angular/label/label'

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
export default class Example {}

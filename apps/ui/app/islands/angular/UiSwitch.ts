import { Component } from '@angular/core'
import { Switch } from '@hamur/ui/angular/switch/switch'
import { Label } from '@hamur/ui/angular/label/label'

@Component({
  selector: 'ui-switch-demo',
  imports: [Label, Switch],
  template: `
    <div class="flex items-center gap-2">
      <span uiSwitch id="airplane" [defaultChecked]="true"></span>
      <label uiLabel for="airplane">Airplane mode</label>
    </div>
  `,
})
export default class Example {}

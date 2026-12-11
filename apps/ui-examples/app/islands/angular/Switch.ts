import { Component } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'switch-example',
  imports: [Switch],
  template: `
    <label class="row">
      <span hamurSwitchRoot class="switch" [defaultChecked]="true">
        <span hamurSwitchThumb class="thumb"></span>
      </span>
      Airplane mode
    </label>
  `,
})
export default class Example {}

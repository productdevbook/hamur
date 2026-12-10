import { Component } from '@angular/core'
import { Label } from '@hamur/ui/angular/label/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@hamur/ui/angular/password-input/password-input'

@Component({
  selector: 'ui-password-input-demo',
  imports: [Label, PasswordInput, PasswordInputInput, PasswordInputToggle],
  template: `
    <div class="grid w-64 gap-2">
      <label uiLabel for="password-input-demo">Password</label>
      <div uiPasswordInput>
        <input uiPasswordInputInput id="password-input-demo" />
        <button uiPasswordInputToggle></button>
      </div>
    </div>
  `,
})
export default class Example {}

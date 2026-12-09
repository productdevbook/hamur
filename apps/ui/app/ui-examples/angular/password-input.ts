import { Component } from '@angular/core'
import { Label } from '@/components/ui/label/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@/components/ui/password-input/password-input'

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
export class Example {}

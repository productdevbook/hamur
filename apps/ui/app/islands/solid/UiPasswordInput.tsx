import { Label } from '@hamur/ui/solid/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@hamur/ui/solid/password-input'

export default function PasswordInputDemo() {
  return (
    <div class="grid w-64 gap-2">
      <Label for="password-input-demo">Password</Label>
      <PasswordInput>
        <PasswordInputInput id="password-input-demo" />
        <PasswordInputToggle />
      </PasswordInput>
    </div>
  )
}

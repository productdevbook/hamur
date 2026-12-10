import { Label } from '@hamur/ui/react/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@hamur/ui/react/password-input'

export default function PasswordInputDemo() {
  return (
    <div className="grid w-64 gap-2">
      <Label htmlFor="password-input-demo">Password</Label>
      <PasswordInput>
        <PasswordInputInput id="password-input-demo" />
        <PasswordInputToggle />
      </PasswordInput>
    </div>
  )
}

import { Label } from '@/components/ui/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@/components/ui/password-input'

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

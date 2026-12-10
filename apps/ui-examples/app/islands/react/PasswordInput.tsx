import { Field } from '@hamur/ui-react/field'
import { PasswordInput } from '@hamur/ui-react/password-input'
import { play } from './_play'

function EyeIcon({ off = false }: { off?: boolean }) {
  return (
    <svg
      className={`password-input-icon ${off ? 'password-input-eye-off' : 'password-input-eye'}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
      {off ? <path d="m2.5 2.5 11 11" /> : null}
    </svg>
  )
}

export default function PasswordInputExample() {
  return (
    <Field.Root name="password" className="field">
      <Field.Label>Password</Field.Label>
      <PasswordInput.Root className="password-input" {...play('Root')}>
        <PasswordInput.Input className="input password-input-input" {...play('Input')} />
        <PasswordInput.Toggle className="password-input-toggle" {...play('Toggle')}>
          <PasswordInput.Indicator className="password-input-indicator" {...play('Indicator')}>
            <EyeIcon />
            <EyeIcon off />
          </PasswordInput.Indicator>
        </PasswordInput.Toggle>
      </PasswordInput.Root>
      <Field.Description className="muted">
        The eye shows the password as text, and hides it again.
      </Field.Description>
    </Field.Root>
  )
}

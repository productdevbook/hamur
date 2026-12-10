import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { Meter } from '@hamur/ui-react/meter'
import { PasswordInput } from '@hamur/ui-react/password-input'
import { play } from './_play'

const strengths = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
const strengthOf = (password: string) =>
  [8, 12, 16, 20].filter((length) => password.length >= length).length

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

export default function PasswordInputNewPasswordExample() {
  const [password, setPassword] = React.useState('')
  const [created, setCreated] = React.useState('')
  const strength = strengthOf(password)
  return (
    <Form
      className="stack"
      onFormSubmit={(values) => setCreated(`Created an account for ${String(values.email)}`)}
    >
      <Field.Root name="email" className="field">
        <Field.Label>Email</Field.Label>
        <Field.Control
          type="email"
          className="input"
          autoComplete="email"
          required
          placeholder="ada@example.com"
        />
        <Field.Error className="error" />
      </Field.Root>
      <Field.Root name="password" className="field">
        <Field.Label>Password</Field.Label>
        <PasswordInput.Root className="password-input" {...play('Root')}>
          <PasswordInput.Input
            className="input password-input-input"
            autoComplete="new-password"
            required
            minLength={8}
            {...play('Input', { onValueChange: setPassword })}
          />
          <PasswordInput.Toggle className="password-input-toggle" {...play('Toggle')}>
            <PasswordInput.Indicator className="password-input-indicator" {...play('Indicator')}>
              <EyeIcon />
              <EyeIcon off />
            </PasswordInput.Indicator>
          </PasswordInput.Toggle>
        </PasswordInput.Root>
        <Meter.Root
          className="range password-input-meter"
          value={strength}
          max={4}
          getAriaValueText={(_, value) => strengths[value]}
        >
          <Meter.Label className="muted">Strength</Meter.Label>
          <Meter.Track className="range-track">
            <Meter.Indicator className="range-fill" />
          </Meter.Track>
        </Meter.Root>
        <Field.Description className="muted">
          {strengths[strength]}. Use at least 8 characters; a longer one is stronger.
        </Field.Description>
        <Field.Error className="error" match="valueMissing">
          Choose a password.
        </Field.Error>
        <Field.Error className="error" match="tooShort">
          Use at least 8 characters.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Create account
      </button>
      {created ? <p className="muted">{created}</p> : null}
    </Form>
  )
}

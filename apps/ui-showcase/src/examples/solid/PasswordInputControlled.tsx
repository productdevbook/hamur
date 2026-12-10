import { createSignal, Show } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { Field } from '@hamur/ui-solid/field'
import { PasswordInput } from '@hamur/ui-solid/password-input'
import { play } from '../play'

function EyeIcon(props: { off?: boolean }) {
  return (
    <svg
      class={`password-input-icon ${props.off ? 'password-input-eye-off' : 'password-input-eye'}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
    >
      <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
      <Show when={props.off}>
        <path d="m2.5 2.5 11 11" />
      </Show>
    </svg>
  )
}

export default function PasswordInputControlledExample() {
  const [visible, setVisible] = createSignal(false)
  return (
    <div class="stack">
      <Field.Root name="wifi" class="field">
        <Field.Label>Wi-Fi password</Field.Label>
        <PasswordInput.Root
          class="password-input"
          visible={visible()}
          {...play('Root', { onVisibleChange: (next: boolean) => setVisible(next) })}
        >
          <PasswordInput.Input
            class="input password-input-input"
            defaultValue="correct horse battery staple"
            {...play('Input')}
          />
          <PasswordInput.Toggle class="password-input-toggle" {...play('Toggle')}>
            <PasswordInput.Indicator class="password-input-indicator" {...play('Indicator')}>
              <EyeIcon />
              <EyeIcon off />
            </PasswordInput.Indicator>
          </PasswordInput.Toggle>
        </PasswordInput.Root>
      </Field.Root>
      <label class="row">
        <Checkbox.Root
          class="checkbox"
          checked={visible()}
          onCheckedChange={(checked: boolean) => setVisible(checked)}
        >
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        Show the password
      </label>
      <p class="muted">The password is {visible() ? 'shown' : 'hidden'}</p>
    </div>
  )
}

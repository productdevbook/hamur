import { For } from 'solid-js'
import { OTPField } from '@hamur/ui-solid/otp-field'
import { play } from '../play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

export default function OTPFieldAlphanumericExample() {
  return (
    <div class="field">
      <label for="otp-alphanumeric">Recovery code</label>
      <OTPField.Root
        id="otp-alphanumeric"
        class="otp"
        length={CODE_LENGTH}
        validationType="alphanumeric"
        aria-describedby="otp-alphanumeric-description"
        {...play('Root')}
      >
        <For each={slots}>
          {(index) => (
            <OTPField.Input
              class="input otp-input"
              aria-label={index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`}
              {...play('Input')}
            />
          )}
        </For>
      </OTPField.Root>
      <p id="otp-alphanumeric-description" class="muted">
        Accept letters and numbers for backup codes such as <code class="code">A7C9XZ</code>.
      </p>
    </div>
  )
}

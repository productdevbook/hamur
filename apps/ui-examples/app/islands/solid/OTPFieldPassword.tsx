import { For } from 'solid-js'
import { OTPField } from '@hamur/ui-solid/otp-field'
import { play } from './_play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

export default function OTPFieldPasswordExample() {
  return (
    <div class="field">
      <label for="otp-password">Access code</label>
      <OTPField.Root
        id="otp-password"
        class="otp"
        length={CODE_LENGTH}
        mask
        aria-describedby="otp-password-description"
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
      <p id="otp-password-description" class="muted">
        Use <code class="code">mask</code> to obscure the code on shared screens.
      </p>
    </div>
  )
}

import { For } from 'solid-js'
import { OTPField } from '@hamur/ui-solid/otp-field'
import { play } from '../play'

const OTP_LENGTH = 6

export default function OTPFieldGroupedExample() {
  return (
    <div class="field">
      <label for="otp-grouped">Verification code</label>
      <OTPField.Root id="otp-grouped" class="otp" length={OTP_LENGTH} {...play('Root')}>
        <div class="otp-group">
          <For each={[0, 1, 2]}>
            {(index) => (
              <OTPField.Input
                class="input otp-input"
                aria-label={index === 0 ? undefined : `Character ${index + 1} of ${OTP_LENGTH}`}
                {...play('Input')}
              />
            )}
          </For>
        </div>
        <OTPField.Separator class="otp-separator" {...play('Separator')} />
        <div class="otp-group">
          <For each={[3, 4, 5]}>
            {(index) => (
              <OTPField.Input
                class="input otp-input"
                aria-label={`Character ${index + 1} of ${OTP_LENGTH}`}
                {...play('Input')}
              />
            )}
          </For>
        </div>
      </OTPField.Root>
    </div>
  )
}

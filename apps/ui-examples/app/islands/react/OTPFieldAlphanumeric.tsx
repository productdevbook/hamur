import { OTPField } from '@hamur/ui-react/otp-field'
import { play } from './_play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

export default function OTPFieldAlphanumericExample() {
  return (
    <div className="field">
      <label htmlFor="otp-alphanumeric">Recovery code</label>
      <OTPField.Root
        id="otp-alphanumeric"
        className="otp"
        length={CODE_LENGTH}
        validationType="alphanumeric"
        aria-describedby="otp-alphanumeric-description"
        {...play('Root')}
      >
        {slots.map((index) => (
          <OTPField.Input
            key={index}
            className="input otp-input"
            aria-label={index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`}
            {...play('Input')}
          />
        ))}
      </OTPField.Root>
      <p id="otp-alphanumeric-description" className="muted">
        Accept letters and numbers for backup codes such as <code className="code">A7C9XZ</code>.
      </p>
    </div>
  )
}

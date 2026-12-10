import { OTPField } from '@hamur/ui-react/otp-field'
import { play } from './_play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

export default function OTPFieldPasswordExample() {
  return (
    <div className="field">
      <label htmlFor="otp-password">Access code</label>
      <OTPField.Root
        id="otp-password"
        className="otp"
        length={CODE_LENGTH}
        mask
        aria-describedby="otp-password-description"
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
      <p id="otp-password-description" className="muted">
        Use <code className="code">mask</code> to obscure the code on shared screens.
      </p>
    </div>
  )
}

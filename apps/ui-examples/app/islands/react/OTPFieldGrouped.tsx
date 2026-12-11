import { OTPField } from '@hamur/ui-react/otp-field'
import { play } from './_play'

const OTP_LENGTH = 6

export default function OTPFieldGroupedExample() {
  return (
    <div className="field">
      <label htmlFor="otp-grouped">Verification code</label>
      <OTPField.Root id="otp-grouped" className="otp" length={OTP_LENGTH} {...play('Root')}>
        <div className="otp-group">
          {[0, 1, 2].map((index) => (
            <OTPField.Input
              key={index}
              className="input otp-input"
              aria-label={index === 0 ? undefined : `Character ${index + 1} of ${OTP_LENGTH}`}
              {...play('Input')}
            />
          ))}
        </div>
        <OTPField.Separator className="otp-separator" {...play('Separator')} />
        <div className="otp-group">
          {[3, 4, 5].map((index) => (
            <OTPField.Input
              key={index}
              className="input otp-input"
              aria-label={`Character ${index + 1} of ${OTP_LENGTH}`}
              {...play('Input')}
            />
          ))}
        </div>
      </OTPField.Root>
    </div>
  )
}

import * as React from 'react'
import { OTPField } from '@hamur/ui-react/otp-field'
import { play } from './_play'

export default function OTPFieldExample() {
  const [code, setCode] = React.useState('')
  const [entered, setEntered] = React.useState<string | null>(null)
  const onCodeChange = (value: string) => {
    setCode(value)
    setEntered(null)
  }
  return (
    <div className="stack">
      <label htmlFor="otp-code">Verification code</label>
      <OTPField.Root
        id="otp-code"
        className="otp"
        length={6}
        {...play('Root', { onValueChange: onCodeChange, onValueComplete: setEntered })}
      >
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <React.Fragment key={index}>
            {index === 3 ? (
              <OTPField.Separator className="otp-separator" {...play('Separator')} />
            ) : null}
            <OTPField.Input
              className="input otp-input"
              aria-label={index === 0 ? undefined : `Character ${index + 1} of 6`}
              {...play('Input')}
            />
          </React.Fragment>
        ))}
      </OTPField.Root>
      <p className="muted">{entered ? `Code entered: ${entered}` : `${code.length} of 6 digits`}</p>
    </div>
  )
}

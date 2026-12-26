import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@hamur/ui/react/input-otp'

export default function InputOTPDemo() {
  return (
    <InputOTP length={6} id="otp-first" aria-label="One-time code">
      <InputOTPGroup>
        <label htmlFor="otp-first" className="sr-only">Digit 1 of 6</label>
        <InputOTPSlot />
        <InputOTPSlot aria-label="Digit 2 of 6" />
        <InputOTPSlot aria-label="Digit 3 of 6" />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot aria-label="Digit 4 of 6" />
        <InputOTPSlot aria-label="Digit 5 of 6" />
        <InputOTPSlot aria-label="Digit 6 of 6" />
      </InputOTPGroup>
    </InputOTP>
  )
}

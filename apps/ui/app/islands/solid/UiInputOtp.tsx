import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@hamur/ui/solid/input-otp'

export default function InputOTPDemo() {
  return (
    <InputOTP length={6} aria-label="One-time code">
      <InputOTPGroup>
        <InputOTPSlot />
        <InputOTPSlot />
        <InputOTPSlot />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot />
        <InputOTPSlot />
        <InputOTPSlot />
      </InputOTPGroup>
    </InputOTP>
  )
}

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OTPField as OTPFieldPrimitive,
    type OTPFieldRootProps,
  } from '@hamur/ui-svelte/otp-field'
  import { inputOtpClassName } from '../../styles/input-otp.ts'
  import { cn } from '../../styles/utils.ts'

  // shadcn's names over Base UI's OTP Field: `InputOTP` is the root (`length`, not input-otp's
  // `maxLength`; `class` styles the container, so there is no `containerClass`), and each
  // `InputOTPSlot` is an OTP Field input that takes its index from its order, so it has no `index`.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: OTPFieldRootProps & { class?: ClassValue } = $props()
</script>

<OTPFieldPrimitive.Root
  bind:ref
  data-slot="input-otp"
  spellcheck={false}
  class={cn(inputOtpClassName, className)}
  {...restProps}
/>

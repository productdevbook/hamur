<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OTPField as OTPFieldPrimitive,
    type OTPFieldInputProps,
  } from '@hamur/ui-svelte/otp-field'
  import { inputOtpSlotClassName } from '../../styles/input-otp.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: Omit<OTPFieldInputProps, 'aria-label'> & {
    'aria-label'?: string
    class?: ClassValue
  } = $props()
</script>

<OTPFieldPrimitive.Input
  bind:ref
  data-slot="input-otp-slot"
  class={cn(inputOtpSlotClassName, className)}
  {...restProps}
/>

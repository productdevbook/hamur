<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OTPField as OTPFieldPrimitive,
    type OTPFieldSeparatorProps,
  } from '@hamur/ui-svelte/otp-field'
  import { inputOtpSeparatorClassName } from '../../styles/input-otp.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: OTPFieldSeparatorProps & { class?: ClassValue } = $props()
</script>

<OTPFieldPrimitive.Separator
  bind:ref
  data-slot="input-otp-separator"
  class={cn(inputOtpSeparatorClassName, className)}
  {...restProps}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12h14" />
  </svg>
</OTPFieldPrimitive.Separator>

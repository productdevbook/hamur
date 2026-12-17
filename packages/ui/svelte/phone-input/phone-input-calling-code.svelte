<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputCallingCodeProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputCallingCodeClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputCallingCodeProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.CallingCode
  bind:ref
  data-slot="phone-input-calling-code"
  class={cn(phoneInputCallingCodeClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputInputProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputInputClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputInputProps & { class?: ClassValue; ref?: HTMLInputElement | null; } = $props()
</script>

<PhoneInputPrimitive.Input
  bind:ref
  data-slot="phone-input-input"
  class={cn(phoneInputInputClassName, className)}
  {...restProps}
/>

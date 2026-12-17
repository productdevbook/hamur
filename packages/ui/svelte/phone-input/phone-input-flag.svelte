<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputFlagProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputFlagClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputFlagProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Flag
  bind:ref
  data-slot="phone-input-flag"
  class={cn(phoneInputFlagClassName, className)}
  {...restProps}
/>

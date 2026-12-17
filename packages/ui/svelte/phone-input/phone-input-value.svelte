<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputValueProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputValueClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputValueProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Value
  bind:ref
  data-slot="phone-input-value"
  class={cn(phoneInputValueClassName, className)}
  {...restProps}
/>

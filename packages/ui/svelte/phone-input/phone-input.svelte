<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputRootProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputRootProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Root
  bind:ref
  data-slot="phone-input"
  class={cn(phoneInputClassName, className)}
  {...restProps}
/>

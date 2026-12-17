<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { PhoneInputTriggerProps } from '@hamur/ui-svelte/phone-input'
  import { phoneInputTriggerClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PhoneInputTriggerProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Trigger
  bind:ref
  data-slot="phone-input-trigger"
  class={cn(phoneInputTriggerClassName, className)}
  {...restProps}
/>

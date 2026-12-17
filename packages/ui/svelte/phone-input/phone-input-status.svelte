<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxStatusProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputStatusClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxStatusProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Status
  bind:ref
  data-slot="phone-input-status"
  class={cn(phoneInputStatusClassName, className)}
  {...restProps}
/>

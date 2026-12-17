<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxListProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputListClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxListProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.List
  bind:ref
  data-slot="phone-input-list"
  class={cn(phoneInputListClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxItemProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputItemClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxItemProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Item
  bind:ref
  data-slot="phone-input-item"
  class={cn(phoneInputItemClassName, className)}
  {...restProps}
/>

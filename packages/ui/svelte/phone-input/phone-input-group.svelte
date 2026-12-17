<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxGroupProps } from '@hamur/ui-svelte/combobox'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxGroupProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Group
  bind:ref
  data-slot="phone-input-group"
  class={cn(className)}
  {...restProps}
/>

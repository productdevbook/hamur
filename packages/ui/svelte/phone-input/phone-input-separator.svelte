<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxSeparatorProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputSeparatorClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxSeparatorProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Separator
  bind:ref
  data-slot="phone-input-separator"
  class={cn(phoneInputSeparatorClassName, className)}
  {...restProps}
/>

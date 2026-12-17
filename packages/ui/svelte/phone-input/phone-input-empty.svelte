<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxEmptyProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputEmptyClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxEmptyProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Empty
  bind:ref
  data-slot="phone-input-empty"
  class={cn(phoneInputEmptyClassName, className)}
  {...restProps}
/>

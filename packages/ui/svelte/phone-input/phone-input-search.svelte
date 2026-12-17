<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxInputProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputSearchClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxInputProps & { class?: ClassValue; ref?: HTMLInputElement | null; } = $props()
</script>

<PhoneInputPrimitive.Search
  bind:ref
  data-slot="phone-input-search"
  class={cn(phoneInputSearchClassName, className)}
  {...restProps}
/>

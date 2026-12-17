<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxPopupProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputPopupClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxPopupProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Popup
  bind:ref
  data-slot="phone-input-popup"
  class={cn(phoneInputPopupClassName, className)}
  {...restProps}
/>

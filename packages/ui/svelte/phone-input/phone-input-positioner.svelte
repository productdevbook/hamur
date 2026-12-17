<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxPositionerProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputPositionerClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: ComboboxPositionerProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.Positioner
  bind:ref
  data-slot="phone-input-positioner"
  {sideOffset}
  class={cn(phoneInputPositionerClassName, className)}
  {...restProps}
/>

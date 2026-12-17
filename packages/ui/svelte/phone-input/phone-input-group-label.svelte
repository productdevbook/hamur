<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-svelte/phone-input'
  import type { ComboboxGroupLabelProps } from '@hamur/ui-svelte/combobox'
  import { phoneInputGroupLabelClassName } from '../../styles/phone-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxGroupLabelProps & { class?: ClassValue } = $props()
</script>

<PhoneInputPrimitive.GroupLabel
  bind:ref
  data-slot="phone-input-group-label"
  class={cn(phoneInputGroupLabelClassName, className)}
  {...restProps}
/>

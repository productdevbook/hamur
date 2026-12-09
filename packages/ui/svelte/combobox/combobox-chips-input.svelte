<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxInputProps } from '@hamur/ui-svelte/combobox'
  import { comboboxChipInputClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxInputProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Input
  bind:ref
  data-slot="combobox-chip-input"
  class={cn(comboboxChipInputClassName, className)}
  {...restProps}
/>

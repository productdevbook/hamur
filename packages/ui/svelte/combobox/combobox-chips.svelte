<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxChipsProps } from '@hamur/ui-svelte/combobox'
  import { comboboxChipsClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxChipsProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Chips
  bind:ref
  data-slot="combobox-chips"
  class={cn(comboboxChipsClassName, className)}
  {...restProps}
/>

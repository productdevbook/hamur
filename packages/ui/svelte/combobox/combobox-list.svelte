<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxListProps } from '@hamur/ui-svelte/combobox'
  import { comboboxListClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxListProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.List
  bind:ref
  data-slot="combobox-list"
  class={cn(comboboxListClassName, className)}
  {...restProps}
/>

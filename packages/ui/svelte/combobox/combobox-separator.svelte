<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxSeparatorProps } from '@hamur/ui-svelte/combobox'
  import { comboboxSeparatorClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxSeparatorProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Separator
  bind:ref
  data-slot="combobox-separator"
  class={cn(comboboxSeparatorClassName, className)}
  {...restProps}
/>

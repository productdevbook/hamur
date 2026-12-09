<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxEmptyProps } from '@hamur/ui-svelte/combobox'
  import { comboboxEmptyClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxEmptyProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Empty
  bind:ref
  data-slot="combobox-empty"
  class={cn(comboboxEmptyClassName, className)}
  {...restProps}
/>

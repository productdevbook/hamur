<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxGroupLabelProps } from '@hamur/ui-svelte/combobox'
  import { comboboxLabelClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxGroupLabelProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.GroupLabel
  bind:ref
  data-slot="combobox-label"
  class={cn(comboboxLabelClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Combobox as ComboboxPrimitive } from '@hamur/ui-svelte/combobox'
  import { comboboxRowClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof ComboboxPrimitive.Row> = $props()
</script>

<ComboboxPrimitive.Row
  bind:ref
  data-slot="combobox-row"
  class={cn(comboboxRowClassName, className)}
  {...restProps}
/>

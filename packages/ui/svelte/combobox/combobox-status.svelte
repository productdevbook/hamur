<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Combobox as ComboboxPrimitive } from '@hamur/ui-svelte/combobox'
  import { comboboxStatusClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof ComboboxPrimitive.Status> = $props()
</script>

<ComboboxPrimitive.Status
  bind:ref
  data-slot="combobox-status"
  class={cn(comboboxStatusClassName, className)}
  {...restProps}
/>

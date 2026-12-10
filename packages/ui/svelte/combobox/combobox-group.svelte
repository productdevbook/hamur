<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxGroupProps,
  } from '@hamur/ui-svelte/combobox'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxGroupProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Group bind:ref data-slot="combobox-group" class={cn(className)} {...restProps} />

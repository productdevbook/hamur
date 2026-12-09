<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxGroupProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxGroupClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxGroupProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.Group
  bind:ref
  data-slot="listbox-group"
  class={cn(listboxGroupClassName, className)}
  {...restProps}
/>

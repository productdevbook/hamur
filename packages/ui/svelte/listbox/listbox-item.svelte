<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxItemProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxItemClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxItemProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.Item
  bind:ref
  data-slot="listbox-item"
  class={cn(listboxItemClassName, className)}
  {...restProps}
/>

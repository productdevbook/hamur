<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxItemTextProps,
  } from '@hamur/ui-svelte/listbox'
  import { listboxItemTextClassName } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListboxItemTextProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.ItemText
  bind:ref
  data-slot="listbox-item-text"
  class={cn(listboxItemTextClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SortableList as SortableListPrimitive,
    type SortableListRootProps,
  } from '@hamur/ui-svelte/sortable-list'
  import { sortableListClassName } from '../../styles/sortable-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SortableListRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<SortableListPrimitive.Root
  bind:ref
  data-slot="sortable-list"
  class={cn(sortableListClassName, className)}
  {...restProps}
/>

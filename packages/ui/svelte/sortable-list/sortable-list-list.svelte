<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SortableList as SortableListPrimitive,
    type SortableListListProps,
  } from '@hamur/ui-svelte/sortable-list'
  import { sortableListListClassName } from '../../styles/sortable-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SortableListListProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['ol'] | null } = $props()
</script>

<SortableListPrimitive.List
  bind:ref
  data-slot="sortable-list-list"
  class={cn(sortableListListClassName, className)}
  {...restProps}
/>

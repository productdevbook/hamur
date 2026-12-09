<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SortableList as SortableListPrimitive,
    type SortableListItemProps,
  } from '@hamur/ui-svelte/sortable-list'
  import { sortableListItemClassName } from '../../styles/sortable-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SortableListItemProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['li'] | null } = $props()
</script>

<SortableListPrimitive.Item
  bind:ref
  data-slot="sortable-list-item"
  class={cn(sortableListItemClassName, className)}
  {...restProps}
/>

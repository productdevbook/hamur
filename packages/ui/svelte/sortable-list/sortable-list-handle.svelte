<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SortableList as SortableListPrimitive,
    type SortableListHandleProps,
  } from '@hamur/ui-svelte/sortable-list'
  import {
    sortableListHandleClassName,
    sortableListHorizontalIconClassName,
    sortableListIconClassName,
    sortableListVerticalIconClassName,
  } from '../../styles/sortable-list.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SortableListHandleProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['button'] | null } = $props()

  const verticalDots = [
    [9, 12],
    [9, 5],
    [9, 19],
    [15, 12],
    [15, 5],
    [15, 19],
  ]
  const horizontalDots = [
    [12, 9],
    [19, 9],
    [5, 9],
    [12, 15],
    [19, 15],
    [5, 15],
  ]
</script>

<SortableListPrimitive.Handle
  bind:ref
  data-slot="sortable-list-handle"
  class={cn(
    buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    sortableListHandleClassName,
    className,
  )}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={cn(sortableListIconClassName, sortableListVerticalIconClassName)}
    >
      {#each verticalDots as [cx, cy] (`${cx}-${cy}`)}
        <circle {cx} {cy} r="1" />
      {/each}
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={cn(sortableListIconClassName, sortableListHorizontalIconClassName)}
    >
      {#each horizontalDots as [cx, cy] (`${cx}-${cy}`)}
        <circle {cx} {cy} r="1" />
      {/each}
    </svg>
  {/if}
</SortableListPrimitive.Handle>

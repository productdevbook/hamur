<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SortableList as SortableListPrimitive,
    type SortableListMoveButtonProps,
  } from '@hamur/ui-svelte/sortable-list'
  import {
    sortableListIconClassName,
    sortableListMoveButtonClassName,
    sortableListMoveHorizontalIconClassName,
    sortableListVerticalIconClassName,
  } from '../../styles/sortable-list.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type SortableListMoveTarget = SortableListMoveButtonProps['to']

  let {
    ref = $bindable(null),
    class: className,
    to,
    children,
    ...restProps
  }: SortableListMoveButtonProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['button'] | null } = $props()

  const moveIcons: Record<SortableListMoveTarget, { vertical: string[]; horizontal: string[] }> = {
    previous: { vertical: ['m18 15-6-6-6 6'], horizontal: ['m15 18-6-6 6-6'] },
    next: { vertical: ['m6 9 6 6 6-6'], horizontal: ['m9 18 6-6-6-6'] },
    first: {
      vertical: ['m17 11-5-5-5 5', 'm17 18-5-5-5 5'],
      horizontal: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
    },
    last: {
      vertical: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'],
      horizontal: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
    },
  }
</script>

<SortableListPrimitive.MoveButton
  bind:ref
  {to}
  data-slot="sortable-list-move-button"
  class={cn(
    buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    sortableListMoveButtonClassName,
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
      {#each moveIcons[to].vertical as d (d)}
        <path {d} />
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
      class={cn(sortableListIconClassName, sortableListMoveHorizontalIconClassName)}
    >
      {#each moveIcons[to].horizontal as d (d)}
        <path {d} />
      {/each}
    </svg>
  {/if}
</SortableListPrimitive.MoveButton>

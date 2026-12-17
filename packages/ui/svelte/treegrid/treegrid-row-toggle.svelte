<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridRowToggleProps } from '@hamur/ui-svelte/treegrid'
  import { treegridRowToggleClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreegridRowToggleProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.RowToggle
  bind:ref
  data-slot="treegrid-row-toggle"
  class={cn(treegridRowToggleClassName, className)}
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
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  {/if}
</TreegridPrimitive.RowToggle>

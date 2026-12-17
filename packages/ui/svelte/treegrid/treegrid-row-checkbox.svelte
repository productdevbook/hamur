<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridRowCheckboxProps } from '@hamur/ui-svelte/treegrid'
  import { treegridCheckboxClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'
  import TreegridCheckboxIndicator from './treegrid-checkbox-indicator.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreegridRowCheckboxProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.RowCheckbox
  bind:ref
  data-slot="treegrid-row-checkbox"
  class={cn(treegridCheckboxClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <TreegridCheckboxIndicator />
  {/if}
</TreegridPrimitive.RowCheckbox>

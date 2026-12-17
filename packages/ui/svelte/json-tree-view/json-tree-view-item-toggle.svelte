<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewItemToggleProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewItemToggleClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: JsonTreeViewItemToggleProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.ItemToggle
  bind:ref
  data-slot="json-tree-view-item-toggle"
  class={cn(jsonTreeViewItemToggleClassName, className)}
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
</JsonTreeViewPrimitive.ItemToggle>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewCountProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewCountClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewCountProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Count
  bind:ref
  data-slot="json-tree-view-count"
  class={cn(jsonTreeViewCountClassName, className)}
  {...restProps}
/>

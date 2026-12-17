<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewItemProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewItemClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewItemProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Item
  bind:ref
  data-slot="json-tree-view-item"
  class={cn(jsonTreeViewItemClassName, className)}
  {...restProps}
/>

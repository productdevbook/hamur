<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewItemContentProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewItemContentClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewItemContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.ItemContent
  bind:ref
  data-slot="json-tree-view-item-content"
  class={cn(jsonTreeViewItemContentClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewGroupProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewGroupClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewGroupProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Group
  bind:ref
  data-slot="json-tree-view-group"
  class={cn(jsonTreeViewGroupClassName, className)}
  {...restProps}
/>

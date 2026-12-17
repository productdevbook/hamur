<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewValueProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewValueClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewValueProps & {
    ref?: HTMLElementTagNameMap['bdi'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Value
  bind:ref
  data-slot="json-tree-view-value"
  class={cn(jsonTreeViewValueClassName, className)}
  {...restProps}
/>

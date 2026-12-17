<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewKeyProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewKeyClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewKeyProps & {
    ref?: HTMLElementTagNameMap['bdi'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Key
  bind:ref
  data-slot="json-tree-view-key"
  class={cn(jsonTreeViewKeyClassName, className)}
  {...restProps}
/>

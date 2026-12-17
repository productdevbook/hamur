<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { JsonTreeView as JsonTreeViewPrimitive, type JsonTreeViewRootProps } from '@hamur/ui-svelte/json-tree-view'
  import { jsonTreeViewClassName } from '../../styles/json-tree-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: JsonTreeViewRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<JsonTreeViewPrimitive.Root
  bind:ref
  data-slot="json-tree-view"
  class={cn(jsonTreeViewClassName, className)}
  {...restProps}
/>

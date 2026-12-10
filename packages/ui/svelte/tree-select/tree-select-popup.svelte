<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectPopupProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectPopupClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Popup
  bind:ref
  data-slot="tree-select-popup"
  class={cn(treeSelectPopupClassName, className)}
  {...restProps}
/>

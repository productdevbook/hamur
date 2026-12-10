<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Toolbar as ToolbarPrimitive,
    type ToolbarSeparatorProps,
  } from '@hamur/ui-svelte/toolbar'
  import { toolbarSeparatorClassName } from '../../styles/toolbar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToolbarSeparatorProps & { class?: ClassValue } = $props()
</script>

<ToolbarPrimitive.Separator
  bind:ref
  data-slot="toolbar-separator"
  class={cn(toolbarSeparatorClassName, className)}
  {...restProps}
/>

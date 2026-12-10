<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toolbar as ToolbarPrimitive, type ToolbarGroupProps } from '@hamur/ui-svelte/toolbar'
  import { toolbarGroupClassName } from '../../styles/toolbar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToolbarGroupProps & { class?: ClassValue } = $props()
</script>

<ToolbarPrimitive.Group
  bind:ref
  data-slot="toolbar-group"
  class={cn(toolbarGroupClassName, className)}
  {...restProps}
/>

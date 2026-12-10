<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toolbar as ToolbarPrimitive, type ToolbarInputProps } from '@hamur/ui-svelte/toolbar'
  import { toolbarInputClassName } from '../../styles/toolbar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToolbarInputProps & { class?: ClassValue } = $props()
</script>

<ToolbarPrimitive.Input
  bind:ref
  data-slot="toolbar-input"
  class={cn(toolbarInputClassName, className)}
  {...restProps}
/>

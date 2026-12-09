<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toolbar as ToolbarPrimitive, type ToolbarRootProps } from '@hamur/ui-svelte/toolbar'
  import { toolbarClassName } from '../../styles/toolbar.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (BN-331, question 10), styled from base-vega's
  // neighbours (styles/toolbar.ts).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ToolbarRootProps & { class?: ClassValue } = $props()
</script>

<ToolbarPrimitive.Root
  bind:ref
  data-slot="toolbar"
  class={cn(toolbarClassName, className)}
  {...restProps}
/>

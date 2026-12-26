<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuViewportProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuViewportClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuViewportProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Viewport
  bind:ref
  data-slot="drill-down-menu-viewport"
  class={cn(drillDownMenuViewportClassName, className)}
  {...restProps}
/>

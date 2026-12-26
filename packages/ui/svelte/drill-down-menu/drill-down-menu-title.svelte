<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuTitleProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuTitleClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuTitleProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Title
  bind:ref
  data-slot="drill-down-menu-level-title"
  class={cn(drillDownMenuTitleClassName, className)}
  {...restProps}
/>

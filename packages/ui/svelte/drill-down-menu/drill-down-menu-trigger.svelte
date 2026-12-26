<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuTriggerProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuTriggerClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuTriggerProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Trigger
  bind:ref
  data-slot="drill-down-menu-level-trigger"
  class={cn(drillDownMenuTriggerClassName, className)}
  {...restProps}
/>

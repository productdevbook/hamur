<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuLevelProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuLevelClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuLevelProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Level
  bind:ref
  data-slot="drill-down-menu-level"
  class={cn(drillDownMenuLevelClassName, className)}
  {...restProps}
/>

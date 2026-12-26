<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuListProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuListClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuListProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.List
  bind:ref
  data-slot="drill-down-menu-level-list"
  class={cn(drillDownMenuListClassName, className)}
  {...restProps}
/>

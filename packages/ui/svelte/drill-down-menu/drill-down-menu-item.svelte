<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuItemProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuItemClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuItemProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Item
  bind:ref
  data-slot="drill-down-menu-level-item"
  class={cn(drillDownMenuItemClassName, className)}
  {...restProps}
/>

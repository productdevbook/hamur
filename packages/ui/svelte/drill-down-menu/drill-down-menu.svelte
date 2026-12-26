<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuRootProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuRootProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Root
  bind:ref
  data-slot="drill-down-menu"
  class={cn(drillDownMenuClassName, className)}
  {...restProps}
/>

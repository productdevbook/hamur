<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuBackProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuBackClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuBackProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Back
  bind:ref
  data-slot="drill-down-menu-level-back"
  class={cn(drillDownMenuBackClassName, className)}
  {...restProps}
/>

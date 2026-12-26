<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuLinkProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuLinkClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrillDownMenuLinkProps & { class?: ClassValue } = $props()
</script>

<DrillDownMenuPrimitive.Link
  bind:ref
  data-slot="drill-down-menu-level-link"
  class={cn(drillDownMenuLinkClassName, className)}
  {...restProps}
/>

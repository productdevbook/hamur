<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tabs as TabsPrimitive, type TabsRootProps } from '@hamur/ui-svelte/tabs'
  import { tabsClassName } from '../../styles/tabs.ts'
  import { cn } from '../../styles/utils.ts'

  // `orientation` reaches the Base UI root (base-vega only writes `data-orientation`), so the arrow
  // keys follow it, as in Toggle Group.
  let {
    ref = $bindable(null),
    class: className,
    orientation = 'horizontal',
    ...restProps
  }: TabsRootProps & { class?: ClassValue } = $props()
</script>

<TabsPrimitive.Root
  bind:ref
  data-slot="tabs"
  data-orientation={orientation}
  {orientation}
  class={cn(tabsClassName, className)}
  {...restProps}
/>

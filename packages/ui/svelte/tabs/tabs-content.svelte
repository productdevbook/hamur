<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tabs as TabsPrimitive, type TabsPanelProps } from '@hamur/ui-svelte/tabs'
  import { tabsContentClassName } from '../../styles/tabs.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TabsPanelProps & { class?: ClassValue } = $props()
</script>

<TabsPrimitive.Panel
  bind:ref
  data-slot="tabs-content"
  class={cn(tabsContentClassName, className)}
  {...restProps}
/>

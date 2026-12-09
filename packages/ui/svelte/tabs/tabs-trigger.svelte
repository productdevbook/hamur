<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tabs as TabsPrimitive, type TabsTabProps } from '@hamur/ui-svelte/tabs'
  import { tabsTriggerClassName } from '../../styles/tabs.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TabsTabProps & { class?: ClassValue } = $props()
</script>

<TabsPrimitive.Tab
  bind:ref
  data-slot="tabs-trigger"
  class={cn(tabsTriggerClassName, className)}
  {...restProps}
/>

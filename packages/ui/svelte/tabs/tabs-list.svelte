<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { Tabs as TabsPrimitive, type TabsListProps } from '@hamur/ui-svelte/tabs'
  import { tabsListVariants } from '../../styles/tabs.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    ...restProps
  }: TabsListProps & {
    class?: ClassValue
    variant?: VariantProps<typeof tabsListVariants>['variant']
  } = $props()
</script>

<TabsPrimitive.List
  bind:ref
  data-slot="tabs-list"
  data-variant={variant}
  class={cn(tabsListVariants({ variant }), className)}
  {...restProps}
/>

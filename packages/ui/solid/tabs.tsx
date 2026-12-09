import { omit } from 'solid-js'
import { Tabs as TabsPrimitive } from '@hamur/ui-solid/tabs'
import type {
  TabsListProps,
  TabsPanelProps,
  TabsRootProps,
  TabsTabProps,
} from '@hamur/ui-solid/tabs'
import type { VariantProps } from 'class-variance-authority'
import {
  tabsClassName,
  tabsContentClassName,
  tabsListVariants,
  tabsTriggerClassName,
} from '../styles/tabs.ts'
import { cn } from '../styles/utils.ts'

// `orientation` reaches the Base UI root (base-vega only writes `data-orientation`), so the arrow
// keys follow it, as in Toggle Group.
function Tabs(props: TabsRootProps) {
  const rest = omit(props, 'class', 'orientation')
  const orientation = () => props.orientation ?? 'horizontal'
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation()}
      orientation={orientation()}
      class={cn(tabsClassName, props.class)}
      {...rest}
    />
  )
}

function TabsList(props: TabsListProps & VariantProps<typeof tabsListVariants>) {
  const rest = omit(props, 'class', 'variant')
  const variant = () => props.variant ?? 'default'
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant()}
      class={cn(tabsListVariants({ variant: variant() }), props.class)}
      {...rest}
    />
  )
}

function TabsTrigger(props: TabsTabProps) {
  const rest = omit(props, 'class')
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      class={cn(tabsTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function TabsContent(props: TabsPanelProps) {
  const rest = omit(props, 'class')
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      class={cn(tabsContentClassName, props.class)}
      {...rest}
    />
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants }

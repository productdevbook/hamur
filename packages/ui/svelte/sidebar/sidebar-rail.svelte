<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-svelte/collapsible'
  import { sidebarRailClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { SheetTrigger } from '../sheet'
  import { sidebarSheet, useSidebar } from './sidebar-context.svelte'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: {
    ref?: HTMLButtonElement | null
    class?: ClassValue
    // The button's attributes and handlers, given to the Collapsible or Sheet trigger.
    [attribute: string]: unknown
  } = $props()

  const sidebar = useSidebar()
</script>

{#if sidebar.isMobile}
  <SheetTrigger
    bind:ref
    handle={sidebarSheet}
    data-sidebar="rail"
    data-slot="sidebar-rail"
    aria-label="Toggle Sidebar"
    tabindex={-1}
    title="Toggle Sidebar"
    class={cn(sidebarRailClassName, className)}
    {...restProps}
  />
{:else}
  <CollapsiblePrimitive.Trigger
    bind:ref
    data-sidebar="rail"
    data-slot="sidebar-rail"
    aria-label="Toggle Sidebar"
    tabindex={-1}
    title="Toggle Sidebar"
    class={cn(sidebarRailClassName, className)}
    {...restProps}
  />
{/if}

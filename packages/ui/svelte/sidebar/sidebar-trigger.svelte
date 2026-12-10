<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { ButtonProps } from '@hamur/ui-svelte/button'
  import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-svelte/collapsible'
  import { sidebarTriggerIconClassName, sidebarTriggerLabelClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'
  import { SheetTrigger } from '../sheet'
  import { sidebarSheet, useSidebar } from './sidebar-context.svelte'

  // Toggles the Collapsible on desktop and opens the mobile sheet below the breakpoint. The
  // trigger renders the Button item through a `render` snippet.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: Omit<ButtonProps, 'id'> & {
    id?: string
    class?: ClassValue
    ref?: HTMLButtonElement | null
  } = $props()

  const sidebar = useSidebar()
</script>

{#snippet button(props: Record<string, unknown>)}
  <Button {...props} variant="ghost" size="icon-sm" />
{/snippet}

{#snippet label()}
  <!-- lucide's `PanelLeft`, inline and hidden from assistive technology (10 · As built, BN-319). -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={sidebarTriggerIconClassName}
  >
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
  </svg>
  <span class={sidebarTriggerLabelClassName}>Toggle Sidebar</span>
{/snippet}

{#if sidebar.isMobile}
  <SheetTrigger
    bind:ref
    handle={sidebarSheet}
    data-sidebar="trigger"
    data-slot="sidebar-trigger"
    class={cn(className)}
    render={button}
    {...restProps}
  >
    {@render label()}
  </SheetTrigger>
{:else}
  <CollapsiblePrimitive.Trigger
    bind:ref
    data-sidebar="trigger"
    data-slot="sidebar-trigger"
    class={cn(className)}
    render={button}
    {...restProps}
  >
    {@render label()}
  </CollapsiblePrimitive.Trigger>
{/if}

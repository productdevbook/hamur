<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarTriggerProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarTriggerIconClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // The Trigger renders the Button item through a `render` snippet.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SidebarTriggerProps & { class?: ClassValue } = $props()
</script>

{#snippet button(props: Record<string, unknown>)}
  <Button {...props} variant="ghost" size="icon-sm" />
{/snippet}

<SidebarPrimitive.Trigger
  bind:ref
  data-sidebar="trigger"
  data-slot="sidebar-trigger"
  class={cn(className)}
  render={button}
  {...restProps}
>
  <!-- lucide's `PanelLeft`, inline and hidden from assistive technology. -->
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
</SidebarPrimitive.Trigger>

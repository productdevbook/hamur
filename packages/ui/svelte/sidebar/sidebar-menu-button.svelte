<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuButtonProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuButtonVariants } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip'
  import { useSidebar } from './sidebar-context.svelte'

  type Variants = VariantProps<typeof sidebarMenuButtonVariants>

  // The part keeps the headless `data-slot` (`sidebar-menu-item-button`): the Nav's arrow keys and
  // the focus moves find the items by it. `data-sidebar="menu-button"` is base-vega's name. With
  // `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
  // collapsed to its rail.
  let {
    ref = $bindable(null),
    render,
    isActive = false,
    variant = 'default',
    size = 'default',
    tooltip,
    class: className,
    children,
    ...restProps
  }: SidebarMenuButtonProps & {
    class?: ClassValue
    children?: Snippet
    isActive?: boolean
    tooltip?: string | ComponentProps<typeof TooltipContent>
  } & Variants = $props()

  const sidebar = useSidebar()
  const hidden = $derived(sidebar.state !== 'collapsed' || sidebar.isMobile)
</script>

{#snippet button(props: Record<string, any>)}
  <button type="button" {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet asTrigger(props: Record<string, any>)}
  <TooltipTrigger {...props} render={render as never} />
{/snippet}

{#if !tooltip}
  <SidebarPrimitive.MenuButton
    bind:ref
    data-sidebar="menu-button"
    data-size={size}
    active={isActive}
    render={render ?? button}
    class={cn(sidebarMenuButtonVariants({ variant, size }), className)}
    {...restProps}
  >
    {@render children?.()}
  </SidebarPrimitive.MenuButton>
{:else}
  <Tooltip>
    <SidebarPrimitive.MenuButton
      bind:ref
      data-sidebar="menu-button"
      data-size={size}
      active={isActive}
      render={asTrigger}
      class={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...restProps}
    >
      {@render children?.()}
    </SidebarPrimitive.MenuButton>
    {#if typeof tooltip === 'string'}
      <TooltipContent side="right" align="center" {hidden}>{tooltip}</TooltipContent>
    {:else}
      <TooltipContent side="right" align="center" {hidden} {...tooltip} />
    {/if}
  </Tooltip>
{/if}

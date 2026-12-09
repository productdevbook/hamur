<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { sidebarMenuButtonVariants } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip'
  import { useSidebar } from './sidebar-context.svelte'

  type Variants = VariantProps<typeof sidebarMenuButtonVariants>

  // With `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
  // collapsed on desktop, as in base-vega. The trigger is the element then, with the same
  // attributes, and takes `render`.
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
  }: {
    ref?: HTMLButtonElement | null
    class?: ClassValue
    children?: Snippet
    // The button's attributes and handlers, given to the element or the Tooltip trigger.
    [attribute: string]: unknown
    // The element's state, or the Tooltip trigger's when there is a `tooltip`.
    render?: useRender.RenderProp<Record<string, any>>
    isActive?: boolean
    tooltip?: string | ComponentProps<typeof TooltipContent>
  } & Variants = $props()

  const sidebar = useSidebar()

  const element = useRender({
    defaultTagName: 'button',
    get props() {
      return { ...restProps, class: cn(sidebarMenuButtonVariants({ variant, size }), className) }
    },
    get render() {
      return render
    },
    get state() {
      return { slot: 'sidebar-menu-button', sidebar: 'menu-button', size, active: isActive }
    },
    ref: (node: HTMLButtonElement | null) => {
      ref = node
    },
  })

  const hidden = $derived(sidebar.state !== 'collapsed' || sidebar.isMobile)
</script>

{#if !tooltip}
  <element.component {...element.props} {children} />
{:else}
  <Tooltip>
    <TooltipTrigger
      bind:ref
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-size={size}
      data-active={isActive ? '' : undefined}
      class={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {render}
      {...restProps}
    >
      {@render children?.()}
    </TooltipTrigger>
    {#if typeof tooltip === 'string'}
      <TooltipContent side="right" align="center" {hidden}>{tooltip}</TooltipContent>
    {:else}
      <TooltipContent side="right" align="center" {hidden} {...tooltip} />
    {/if}
  </Tooltip>
{/if}

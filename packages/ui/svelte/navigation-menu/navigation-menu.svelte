<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuPositionerProps,
    type NavigationMenuRootProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import { navigationMenuClassName } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'
  import NavigationMenuPositioner from './navigation-menu-positioner.svelte'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    children,
    positionerProps,
    ...restProps
  }: NavigationMenuRootProps &
    Pick<NavigationMenuPositionerProps, 'align'> & { positionerProps?: Pick<NavigationMenuPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Root
  bind:ref
  data-slot="navigation-menu"
  class={cn(navigationMenuClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <NavigationMenuPositioner {align} {...positionerProps} />
</NavigationMenuPrimitive.Root>

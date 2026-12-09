<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuIconProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import {
    navigationMenuIndicatorArrowClassName,
    navigationMenuIndicatorClassName,
  } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NavigationMenuIconProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Icon
  bind:ref
  data-slot="navigation-menu-indicator"
  class={cn(navigationMenuIndicatorClassName, className)}
  {...restProps}
>
  <div class={navigationMenuIndicatorArrowClassName}></div>
</NavigationMenuPrimitive.Icon>

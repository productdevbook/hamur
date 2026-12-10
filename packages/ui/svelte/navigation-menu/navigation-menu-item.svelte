<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuItemProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import { navigationMenuItemClassName } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NavigationMenuItemProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Item
  bind:ref
  data-slot="navigation-menu-item"
  class={cn(navigationMenuItemClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuListProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import { navigationMenuListClassName } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NavigationMenuListProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.List
  bind:ref
  data-slot="navigation-menu-list"
  class={cn(navigationMenuListClassName, className)}
  {...restProps}
/>

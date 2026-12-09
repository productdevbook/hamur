<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuLinkProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import { navigationMenuLinkClassName } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NavigationMenuLinkProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Link
  bind:ref
  data-slot="navigation-menu-link"
  class={cn(navigationMenuLinkClassName, className)}
  {...restProps}
/>

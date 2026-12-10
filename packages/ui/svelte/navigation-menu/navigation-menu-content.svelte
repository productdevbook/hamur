<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuContentProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import { navigationMenuContentClassName } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NavigationMenuContentProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Content
  bind:ref
  data-slot="navigation-menu-content"
  class={cn(navigationMenuContentClassName, className)}
  {...restProps}
/>

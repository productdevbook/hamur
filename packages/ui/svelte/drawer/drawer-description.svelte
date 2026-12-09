<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Drawer as DrawerPrimitive,
    type DrawerDescriptionProps,
  } from '@hamur/ui-svelte/drawer'
  import { drawerDescriptionClassName } from '../../styles/drawer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrawerDescriptionProps & { class?: ClassValue } = $props()
</script>

<DrawerPrimitive.Description
  bind:ref
  data-slot="drawer-description"
  class={cn(drawerDescriptionClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Drawer as DrawerPrimitive } from '@hamur/ui-svelte/drawer'
  import { drawerSwipeAreaClassName } from '../../styles/drawer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof DrawerPrimitive.SwipeArea> = $props()
</script>

<DrawerPrimitive.SwipeArea
  bind:ref
  data-slot="drawer-swipe-area"
  class={cn(drawerSwipeAreaClassName, className)}
  {...restProps}
/>

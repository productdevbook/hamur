<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Drawer as DrawerPrimitive, type DrawerBackdropProps } from '@hamur/ui-svelte/drawer'
  import { drawerOverlayClassName } from '../../styles/drawer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrawerBackdropProps & { class?: ClassValue } = $props()
</script>

<DrawerPrimitive.Backdrop
  bind:ref
  data-slot="drawer-overlay"
  class={cn(drawerOverlayClassName, className)}
  {...restProps}
/>

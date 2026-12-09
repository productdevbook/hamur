<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Drawer as DrawerPrimitive, type DrawerTitleProps } from '@hamur/ui-svelte/drawer'
  import { drawerTitleClassName } from '../../styles/drawer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DrawerTitleProps & { class?: ClassValue } = $props()
</script>

<DrawerPrimitive.Title
  bind:ref
  data-slot="drawer-title"
  class={cn(drawerTitleClassName, className)}
  {...restProps}
/>

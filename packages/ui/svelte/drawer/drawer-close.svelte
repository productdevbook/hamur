<script lang="ts">
  import { Drawer as DrawerPrimitive, type DrawerCloseProps } from '@hamur/ui-svelte/drawer'

  let { ref = $bindable(null), ...restProps }: DrawerCloseProps = $props()
</script>

<DrawerPrimitive.Close bind:ref data-slot="drawer-close" {...restProps} />

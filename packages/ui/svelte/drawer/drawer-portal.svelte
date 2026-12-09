<script lang="ts">
  import { Drawer as DrawerPrimitive, type DrawerPortalProps } from '@hamur/ui-svelte/drawer'

  let { ref = $bindable(null), ...restProps }: DrawerPortalProps = $props()
</script>

<DrawerPrimitive.Portal bind:ref data-slot="drawer-portal" {...restProps} />

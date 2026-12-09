<script lang="ts">
  import { Drawer as DrawerPrimitive, type DrawerTriggerProps } from '@hamur/ui-svelte/drawer'

  let { ref = $bindable(null), ...restProps }: DrawerTriggerProps = $props()
</script>

<DrawerPrimitive.Trigger bind:ref data-slot="drawer-trigger" {...restProps} />

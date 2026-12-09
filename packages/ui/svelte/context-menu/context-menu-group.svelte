<script lang="ts">
  import type { MenuGroupProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'

  let { ref = $bindable(null), ...restProps }: MenuGroupProps = $props()
</script>

<ContextMenuPrimitive.Group bind:ref data-slot="context-menu-group" {...restProps} />

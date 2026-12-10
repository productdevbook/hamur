<script lang="ts">
  import type { MenuPortalProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'

  let { ref = $bindable(null), ...restProps }: MenuPortalProps = $props()
</script>

<ContextMenuPrimitive.Portal bind:ref data-slot="context-menu-portal" {...restProps} />

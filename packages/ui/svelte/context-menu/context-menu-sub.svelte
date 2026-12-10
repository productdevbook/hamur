<script lang="ts">
  import type { MenuSubmenuRootProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'

  let restProps: MenuSubmenuRootProps = $props()
</script>

<ContextMenuPrimitive.SubmenuRoot {...restProps} />

<script lang="ts">
  import {
    ContextMenu as ContextMenuPrimitive,
    type ContextMenuRootProps,
  } from '@hamur/ui-svelte/context-menu'

  let restProps: ContextMenuRootProps = $props()
</script>

<ContextMenuPrimitive.Root {...restProps} />

<script lang="ts">
  import type { MenuRadioGroupProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'

  let { ref = $bindable(null), ...restProps }: MenuRadioGroupProps = $props()
</script>

<ContextMenuPrimitive.RadioGroup bind:ref data-slot="context-menu-radio-group" {...restProps} />

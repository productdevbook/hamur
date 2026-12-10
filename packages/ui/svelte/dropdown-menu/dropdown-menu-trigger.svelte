<script lang="ts">
  import { Menu as MenuPrimitive, type MenuTriggerProps } from '@hamur/ui-svelte/menu'

  let { ref = $bindable(null), ...restProps }: MenuTriggerProps = $props()
</script>

<MenuPrimitive.Trigger bind:ref data-slot="dropdown-menu-trigger" {...restProps} />

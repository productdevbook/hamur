<script lang="ts">
  import { Menu as MenuPrimitive, type MenuGroupProps } from '@hamur/ui-svelte/menu'

  let { ref = $bindable(null), ...restProps }: MenuGroupProps = $props()
</script>

<MenuPrimitive.Group bind:ref data-slot="dropdown-menu-group" {...restProps} />

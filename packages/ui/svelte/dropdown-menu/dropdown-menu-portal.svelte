<script lang="ts">
  import { Menu as MenuPrimitive, type MenuPortalProps } from '@hamur/ui-svelte/menu'

  let { ref = $bindable(null), ...restProps }: MenuPortalProps = $props()
</script>

<MenuPrimitive.Portal bind:ref data-slot="dropdown-menu-portal" {...restProps} />

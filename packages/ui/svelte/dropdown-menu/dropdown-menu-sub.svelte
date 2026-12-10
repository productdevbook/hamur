<script lang="ts">
  import { Menu as MenuPrimitive, type MenuSubmenuRootProps } from '@hamur/ui-svelte/menu'

  let restProps: MenuSubmenuRootProps = $props()
</script>

<MenuPrimitive.SubmenuRoot {...restProps} />

<script lang="ts">
  import { Menu as MenuPrimitive, type MenuRootProps } from '@hamur/ui-svelte/menu'

  let restProps: MenuRootProps = $props()
</script>

<MenuPrimitive.Root {...restProps} />

<script lang="ts">
  import { Menu as MenuPrimitive, type MenuRadioGroupProps } from '@hamur/ui-svelte/menu'

  let { ref = $bindable(null), ...restProps }: MenuRadioGroupProps = $props()
</script>

<MenuPrimitive.RadioGroup bind:ref data-slot="dropdown-menu-radio-group" {...restProps} />

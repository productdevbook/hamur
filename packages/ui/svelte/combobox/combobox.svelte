<script lang="ts">
  import { Combobox as ComboboxPrimitive, type ComboboxRootProps } from '@hamur/ui-svelte/combobox'

  let restProps: ComboboxRootProps = $props()
</script>

<ComboboxPrimitive.Root {...restProps} />

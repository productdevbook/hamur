<script lang="ts">
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxValueProps,
  } from '@hamur/ui-svelte/combobox'

  // Base UI's value renders no element of its own, so it takes no data-slot (as Dialog's root).
  let restProps: ComboboxValueProps = $props()
</script>

<ComboboxPrimitive.Value {...restProps} />

<script lang="ts">
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxCollectionProps,
  } from '@hamur/ui-svelte/combobox'

  // Base UI's collection renders no element of its own, so it takes no data-slot.
  let restProps: ComboboxCollectionProps = $props()
</script>

<ComboboxPrimitive.Collection {...restProps} />

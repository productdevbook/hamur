<script lang="ts">
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteValueProps,
  } from '@hamur/ui-svelte/autocomplete'

  // `Autocomplete.Value` renders no element, so it has no `data-slot`.
  let restProps: AutocompleteValueProps = $props()
</script>

<AutocompletePrimitive.Value {...restProps} />

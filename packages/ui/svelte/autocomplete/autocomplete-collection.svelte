<script lang="ts">
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteCollectionProps,
  } from '@hamur/ui-svelte/autocomplete'

  // `Autocomplete.Collection` renders no element, so it has no `data-slot`.
  let restProps: AutocompleteCollectionProps = $props()
</script>

<AutocompletePrimitive.Collection {...restProps} />

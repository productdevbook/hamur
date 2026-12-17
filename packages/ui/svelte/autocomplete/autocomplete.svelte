<script lang="ts">
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteRootProps,
  } from '@hamur/ui-svelte/autocomplete'

  // No shadcn item: one name per Base UI part.
  let restProps: AutocompleteRootProps = $props()
</script>

<AutocompletePrimitive.Root {...restProps} />

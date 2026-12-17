<script lang="ts">
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompletePortalProps,
  } from '@hamur/ui-svelte/autocomplete'

  let { ref = $bindable(null), ...restProps }: AutocompletePortalProps = $props()
</script>

<AutocompletePrimitive.Portal bind:ref data-slot="autocomplete-portal" {...restProps} />

<script lang="ts">
  import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
  import { requireRoot } from '../internals/options.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import type { AutocompleteValueProps } from './types'

  // The current value of the autocomplete. Renders no element of its own.
  let { children }: AutocompleteValueProps = $props()
  const value = useSelect(requireRoot('combobox'), (state, options) =>
    autocompleteKind.input(state, options),
  )
</script>

{#if children}{@render children(String(value.value))}{:else if value.value != null}{String(value.value)}{/if}

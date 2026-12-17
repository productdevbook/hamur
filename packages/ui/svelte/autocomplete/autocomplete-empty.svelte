<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteEmptyProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteEmptyClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteEmptyProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Empty
  bind:ref
  data-slot="autocomplete-empty"
  class={cn(autocompleteEmptyClassName, className)}
  {...restProps}
/>

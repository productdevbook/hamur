<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteArrowProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteArrowClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteArrowProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Arrow
  bind:ref
  data-slot="autocomplete-arrow"
  class={cn(autocompleteArrowClassName, className)}
  {...restProps}
/>

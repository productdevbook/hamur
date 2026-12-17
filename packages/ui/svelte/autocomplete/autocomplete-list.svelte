<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteListProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteListClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteListProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.List
  bind:ref
  data-slot="autocomplete-list"
  class={cn(autocompleteListClassName, className)}
  {...restProps}
/>

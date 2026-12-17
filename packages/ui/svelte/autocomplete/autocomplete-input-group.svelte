<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteInputGroupProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteInputGroupClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteInputGroupProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.InputGroup
  bind:ref
  data-slot="autocomplete-input-group"
  class={cn(autocompleteInputGroupClassName, className)}
  {...restProps}
/>

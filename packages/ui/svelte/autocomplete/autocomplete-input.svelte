<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteInputProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteInputClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteInputProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Input
  bind:ref
  data-slot="autocomplete-input"
  class={cn(autocompleteInputClassName, className)}
  {...restProps}
/>

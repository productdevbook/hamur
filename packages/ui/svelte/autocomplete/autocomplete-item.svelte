<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteItemProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteItemClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteItemProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Item
  bind:ref
  data-slot="autocomplete-item"
  class={cn(autocompleteItemClassName, className)}
  {...restProps}
/>

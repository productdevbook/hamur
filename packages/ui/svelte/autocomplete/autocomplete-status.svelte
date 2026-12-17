<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteStatusProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteStatusClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteStatusProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Status
  bind:ref
  data-slot="autocomplete-status"
  class={cn(autocompleteStatusClassName, className)}
  {...restProps}
/>

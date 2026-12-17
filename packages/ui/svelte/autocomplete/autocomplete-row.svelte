<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteRowProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteRowClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteRowProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Row
  bind:ref
  data-slot="autocomplete-row"
  class={cn(autocompleteRowClassName, className)}
  {...restProps}
/>

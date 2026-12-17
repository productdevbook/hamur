<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteGroupLabelProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteGroupLabelClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteGroupLabelProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.GroupLabel
  bind:ref
  data-slot="autocomplete-group-label"
  class={cn(autocompleteGroupLabelClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteGroupProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteGroupProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Group
  bind:ref
  data-slot="autocomplete-group"
  class={cn(className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompletePositionerProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompletePositionerClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 6,
    align = 'start',
    ...restProps
  }: AutocompletePositionerProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Positioner
  bind:ref
  data-slot="autocomplete-positioner"
  {sideOffset}
  {align}
  class={cn(autocompletePositionerClassName, className)}
  {...restProps}
/>

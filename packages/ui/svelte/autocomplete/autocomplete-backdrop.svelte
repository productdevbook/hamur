<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteBackdropProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteBackdropClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteBackdropProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Backdrop
  bind:ref
  data-slot="autocomplete-backdrop"
  class={cn(autocompleteBackdropClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompletePopupProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompletePopupClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompletePopupProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Popup
  bind:ref
  data-slot="autocomplete-popup"
  class={cn(autocompletePopupClassName, className)}
  {...restProps}
/>

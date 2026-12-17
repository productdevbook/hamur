<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteIconProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteIconClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: AutocompleteIconProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Icon
  bind:ref
  data-slot="autocomplete-icon"
  class={cn(autocompleteIconClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
  {/if}
</AutocompletePrimitive.Icon>

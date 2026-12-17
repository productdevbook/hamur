<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteSeparatorProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { autocompleteSeparatorClassName } from '../../styles/autocomplete.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteSeparatorProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Separator
  bind:ref
  data-slot="autocomplete-separator"
  class={cn(autocompleteSeparatorClassName, className)}
  {...restProps}
/>

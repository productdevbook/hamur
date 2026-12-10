<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteEmptyProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { commandEmptyClassName } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteEmptyProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Empty
  bind:ref
  data-slot="command-empty"
  class={cn(commandEmptyClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteGroupProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { commandGroupClassName, commandGroupHeadingClassName } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'

  // cmdk's `heading` is a Base UI group label.
  let {
    ref = $bindable(null),
    class: className,
    heading,
    children,
    ...restProps
  }: AutocompleteGroupProps & { class?: ClassValue; heading?: string } = $props()
</script>

<AutocompletePrimitive.Group
  bind:ref
  data-slot="command-group"
  class={cn(commandGroupClassName, className)}
  {...restProps}
>
  {#if heading != null}
    <AutocompletePrimitive.GroupLabel
      data-slot="command-group-heading"
      class={commandGroupHeadingClassName}
    >
      {heading}
    </AutocompletePrimitive.GroupLabel>
  {/if}
  {@render children?.()}
</AutocompletePrimitive.Group>

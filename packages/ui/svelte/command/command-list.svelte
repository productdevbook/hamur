<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteListProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { commandListClassName } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'
  import { getCommandContext } from './command.svelte'

  // With `items` on `Command`, `children(item, index)` renders each filtered item or group through
  // Base UI's collection (React's function child); without them, `children` renders once.
  let {
    ref = $bindable(null),
    class: className,
    children: listChildren,
    ...restProps
  }: Omit<AutocompleteListProps, 'children'> & {
    ref?: HTMLElement | null
    class?: ClassValue
    children?: Snippet<[item: any, index: number]>
  } = $props()

  const context = getCommandContext()
</script>

<AutocompletePrimitive.List
  bind:ref
  data-slot="command-list"
  class={cn(commandListClassName, className)}
  {...restProps}
>
  {#if context.hasItems}
    <AutocompletePrimitive.Collection>
      {#snippet children(item, index)}
        {@render listChildren?.(item, index)}
      {/snippet}
    </AutocompletePrimitive.Collection>
  {:else}
    {@render (listChildren as Snippet | undefined)?.()}
  {/if}
</AutocompletePrimitive.List>

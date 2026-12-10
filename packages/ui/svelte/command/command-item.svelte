<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteItemProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { commandItemClassName, commandItemIconClassName } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: AutocompleteItemProps & { class?: ClassValue } = $props()
</script>

<AutocompletePrimitive.Item
  bind:ref
  data-slot="command-item"
  class={cn(commandItemClassName, className)}
  {...restProps}
>
  {@render children?.()}<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={commandItemIconClassName}
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
</AutocompletePrimitive.Item>

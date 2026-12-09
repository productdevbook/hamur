<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteInputProps,
  } from '@hamur/ui-svelte/autocomplete'
  import {
    commandInputClassName,
    commandInputGroupClassName,
    commandInputIconClassName,
    commandInputWrapperClassName,
  } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'
  import { InputGroup, InputGroupAddon } from '../input-group'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AutocompleteInputProps & { class?: ClassValue } = $props()
</script>

<div data-slot="command-input-wrapper" class={commandInputWrapperClassName}>
  <InputGroup class={commandInputGroupClassName}>
    <AutocompletePrimitive.Input
      bind:ref
      data-slot="command-input"
      class={cn(commandInputClassName, className)}
      {...restProps}
    />
    <InputGroupAddon>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class={commandInputIconClassName}
      >
        <path d="m21 21-4.34-4.34" />
        <circle cx="11" cy="11" r="8" />
      </svg>
    </InputGroupAddon>
  </InputGroup>
</div>

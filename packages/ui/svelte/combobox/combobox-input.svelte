<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxInputProps,
  } from '@hamur/ui-svelte/combobox'
  import {
    comboboxIconClassName,
    comboboxInputClassName,
    comboboxInputTriggerClassName,
  } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '../input-group'
  import ComboboxTrigger from './combobox-trigger.svelte'

  // The input is the Input Group's, with the trigger and the clear button in its end addon.
  let {
    ref = $bindable(null),
    class: className,
    children,
    disabled = false,
    triggerLabel = 'Show options',
    showTrigger = true,
    showClear = false,
    ...restProps
  }: ComboboxInputProps & {
    class?: ClassValue
    triggerLabel?: string
    showTrigger?: boolean
    showClear?: boolean
  } = $props()
</script>

<InputGroup class={cn(comboboxInputClassName, className)}>
  <ComboboxPrimitive.Input data-slot="input-group-control" bind:ref {...restProps}>
    {#snippet render(props)}
      <InputGroupInput {...props} {disabled} />
    {/snippet}
  </ComboboxPrimitive.Input>
  <InputGroupAddon align="inline-end">
    {#if showTrigger}
      <InputGroupButton
        size="icon-xs"
        variant="ghost"
        aria-label={triggerLabel}
        data-slot="input-group-button"
        class={comboboxInputTriggerClassName}
        {disabled}
      >
        {#snippet render(props)}
          <ComboboxTrigger {...props} />
        {/snippet}
      </InputGroupButton>
    {/if}
    {#if showClear}
      <ComboboxPrimitive.Clear data-slot="combobox-clear" aria-label="Clear selection" {disabled}>
        {#snippet render(props)}
          <InputGroupButton {...props} variant="ghost" size="icon-xs" />
        {/snippet}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class={comboboxIconClassName}
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </ComboboxPrimitive.Clear>
    {/if}
  </InputGroupAddon>
  {@render children?.()}
</InputGroup>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxChipProps } from '@hamur/ui-svelte/combobox'
  import {
    comboboxChipClassName,
    comboboxChipRemoveClassName,
    comboboxIconClassName,
  } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    children,
    showRemove = true,
    ...restProps
  }: ComboboxChipProps & { class?: ClassValue; showRemove?: boolean } = $props()
</script>

<ComboboxPrimitive.Chip
  bind:ref
  data-slot="combobox-chip"
  class={cn(comboboxChipClassName, className)}
  {...restProps}
>
  {@render children?.()}{#if showRemove}
    <ComboboxPrimitive.ChipRemove
      class={comboboxChipRemoveClassName}
      data-slot="combobox-chip-remove"
      aria-label="Remove item"
    >
      {#snippet render(props)}
        <Button {...props} variant="ghost" size="icon-xs" />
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
    </ComboboxPrimitive.ChipRemove>
  {/if}
</ComboboxPrimitive.Chip>

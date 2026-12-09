<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldIncrementProps,
  } from '@hamur/ui-svelte/number-field'
  import {
    numberFieldButtonClassName,
    numberFieldIncrementClassName,
  } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: NumberFieldIncrementProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.Increment
  bind:ref
  data-slot="number-field-increment"
  class={cn(numberFieldButtonClassName, numberFieldIncrementClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's icon, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  {/if}
</NumberFieldPrimitive.Increment>

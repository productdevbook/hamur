<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldDecrementProps,
  } from '@hamur/ui-svelte/number-field'
  import {
    numberFieldButtonClassName,
    numberFieldDecrementClassName,
  } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: NumberFieldDecrementProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.Decrement
  bind:ref
  data-slot="number-field-decrement"
  class={cn(numberFieldButtonClassName, numberFieldDecrementClassName, className)}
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
    </svg>
  {/if}
</NumberFieldPrimitive.Decrement>

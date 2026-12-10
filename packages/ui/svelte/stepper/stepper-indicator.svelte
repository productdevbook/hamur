<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Stepper as StepperPrimitive,
    type StepperIndicatorProps,
  } from '@hamur/ui-svelte/stepper'
  import {
    stepperIndicatorCheckClassName,
    stepperIndicatorClassName,
    stepperIndicatorErrorClassName,
    stepperIndicatorNumberClassName,
  } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: StepperIndicatorProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Indicator
  bind:ref
  data-slot="stepper-indicator"
  class={cn(stepperIndicatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <span class={stepperIndicatorNumberClassName}></span>
    <!-- lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={stepperIndicatorCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={stepperIndicatorErrorClassName}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  {/if}
</StepperPrimitive.Indicator>

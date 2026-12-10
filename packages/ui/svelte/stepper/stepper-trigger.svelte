<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Stepper as StepperPrimitive,
    type StepperTriggerProps,
  } from '@hamur/ui-svelte/stepper'
  import { stepperTriggerClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperTriggerProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Trigger
  bind:ref
  data-slot="stepper-trigger"
  class={cn(stepperTriggerClassName, className)}
  {...restProps}
/>

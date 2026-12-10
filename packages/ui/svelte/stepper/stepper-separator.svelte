<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Stepper as StepperPrimitive,
    type StepperSeparatorProps,
  } from '@hamur/ui-svelte/stepper'
  import { stepperSeparatorClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Separator
  bind:ref
  data-slot="stepper-separator"
  class={cn(stepperSeparatorClassName, className)}
  {...restProps}
/>

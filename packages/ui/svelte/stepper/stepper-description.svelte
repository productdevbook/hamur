<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Stepper as StepperPrimitive,
    type StepperDescriptionProps,
  } from '@hamur/ui-svelte/stepper'
  import { stepperDescriptionClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperDescriptionProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Description
  bind:ref
  data-slot="stepper-description"
  class={cn(stepperDescriptionClassName, className)}
  {...restProps}
/>

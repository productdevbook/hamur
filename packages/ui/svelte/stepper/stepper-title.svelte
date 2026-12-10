<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperTitleProps } from '@hamur/ui-svelte/stepper'
  import { stepperTitleClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperTitleProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Title
  bind:ref
  data-slot="stepper-title"
  class={cn(stepperTitleClassName, className)}
  {...restProps}
/>

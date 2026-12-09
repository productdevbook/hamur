<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperValueProps } from '@hamur/ui-svelte/stepper'
  import { stepperValueClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperValueProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Value
  bind:ref
  data-slot="stepper-value"
  class={cn(stepperValueClassName, className)}
  {...restProps}
/>

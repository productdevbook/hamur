<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperRootProps } from '@hamur/ui-svelte/stepper'
  import { stepperClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperRootProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Root
  bind:ref
  data-slot="stepper"
  class={cn(stepperClassName, className)}
  {...restProps}
/>

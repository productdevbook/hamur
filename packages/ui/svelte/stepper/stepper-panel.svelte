<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperPanelProps } from '@hamur/ui-svelte/stepper'
  import { stepperPanelClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperPanelProps & {
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Panel
  bind:ref
  data-slot="stepper-panel"
  class={cn(stepperPanelClassName, className)}
  {...restProps}
/>

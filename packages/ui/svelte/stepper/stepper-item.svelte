<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperItemProps } from '@hamur/ui-svelte/stepper'
  import { stepperItemClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperItemProps & {
    ref?: HTMLElementTagNameMap['li'] | null
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.Item
  bind:ref
  data-slot="stepper-item"
  class={cn(stepperItemClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperListProps } from '@hamur/ui-svelte/stepper'
  import { stepperListClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: StepperListProps & {
    ref?: HTMLElementTagNameMap['ol'] | null
    class?: ClassValue
  } = $props()
</script>

<StepperPrimitive.List
  bind:ref
  data-slot="stepper-list"
  class={cn(stepperListClassName, className)}
  {...restProps}
/>

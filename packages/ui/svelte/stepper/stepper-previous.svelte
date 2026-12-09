<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Stepper as StepperPrimitive,
    type StepperPreviousProps,
  } from '@hamur/ui-svelte/stepper'
  import { stepperNavigationClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'default',
    ...restProps
  }: StepperPreviousProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<StepperPrimitive.Previous
  bind:ref
  data-slot="stepper-previous"
  class={cn(buttonVariants({ variant, size }), stepperNavigationClassName, className)}
  {...restProps}
/>

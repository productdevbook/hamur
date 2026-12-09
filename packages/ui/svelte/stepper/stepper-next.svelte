<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { Stepper as StepperPrimitive, type StepperNextProps } from '@hamur/ui-svelte/stepper'
  import { stepperNavigationClassName } from '../../styles/stepper.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    ...restProps
  }: StepperNextProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<StepperPrimitive.Next
  bind:ref
  data-slot="stepper-next"
  class={cn(buttonVariants({ variant, size }), stepperNavigationClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightTriggerProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightTriggerClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'default',
    children,
    ...restProps
  }: SpotlightTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<SpotlightPrimitive.Trigger
  bind:ref
  data-slot="spotlight-trigger"
  class={cn(buttonVariants({ variant, size }), spotlightTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SpotlightPrimitive.Trigger>

<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourCloseProps } from '@hamur/ui-svelte/tour'
  import { tourButtonClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'default',
    ...restProps
  }: TourCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<TourPrimitive.Close
  bind:ref
  data-slot="tour-close"
  class={cn(buttonVariants({ variant, size }), tourButtonClassName, className)}
  {...restProps}
/>

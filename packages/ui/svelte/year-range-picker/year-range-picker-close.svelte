<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearPickerCloseProps } from '@hamur/ui-svelte/year-picker'
  import { yearPickerCloseClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: YearPickerCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<YearRangePickerPrimitive.Close
  bind:ref
  data-slot="year-range-picker-close"
  class={cn(buttonVariants({ variant, size }), yearPickerCloseClassName, className)}
  {...restProps}
/>

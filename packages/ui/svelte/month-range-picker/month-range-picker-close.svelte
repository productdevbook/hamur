<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthPickerCloseProps } from '@hamur/ui-svelte/month-picker'
  import { monthPickerCloseClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: MonthPickerCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<MonthRangePickerPrimitive.Close
  bind:ref
  data-slot="month-range-picker-close"
  class={cn(buttonVariants({ variant, size }), monthPickerCloseClassName, className)}
  {...restProps}
/>

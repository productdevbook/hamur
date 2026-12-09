<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerCloseProps } from '@hamur/ui-svelte/date-picker'
  import { datePickerCloseClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: DatePickerCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<DateRangePickerPrimitive.Close
  bind:ref
  data-slot="date-range-picker-close"
  class={cn(buttonVariants({ variant, size }), datePickerCloseClassName, className)}
  {...restProps}
/>

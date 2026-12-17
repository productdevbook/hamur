<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerCloseProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerCloseClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: TimePickerCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<TimeRangePickerPrimitive.Close
  bind:ref
  data-slot="time-range-picker-close"
  class={cn(buttonVariants({ variant, size }), timePickerCloseClassName, className)}
  {...restProps}
/>

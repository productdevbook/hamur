<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerPresetProps } from '@hamur/ui-svelte/date-picker'
  import { datePickerPresetClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: DatePickerPresetProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<DateRangePickerPrimitive.Preset
  bind:ref
  data-slot="date-range-picker-preset"
  class={cn(buttonVariants({ variant, size }), datePickerPresetClassName, className)}
  {...restProps}
/>

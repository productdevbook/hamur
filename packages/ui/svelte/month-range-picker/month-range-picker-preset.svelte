<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthPickerPresetProps } from '@hamur/ui-svelte/month-picker'
  import { monthPickerPresetClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: MonthPickerPresetProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<MonthRangePickerPrimitive.Preset
  bind:ref
  data-slot="month-range-picker-preset"
  class={cn(buttonVariants({ variant, size }), monthPickerPresetClassName, className)}
  {...restProps}
/>

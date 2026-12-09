<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearPickerPresetProps } from '@hamur/ui-svelte/year-picker'
  import { yearPickerPresetClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: YearPickerPresetProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<YearRangePickerPrimitive.Preset
  bind:ref
  data-slot="year-range-picker-preset"
  class={cn(buttonVariants({ variant, size }), yearPickerPresetClassName, className)}
  {...restProps}
/>

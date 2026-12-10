<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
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

<MonthPickerPrimitive.Preset
  bind:ref
  data-slot="month-picker-preset"
  class={cn(buttonVariants({ variant, size }), monthPickerPresetClassName, className)}
  {...restProps}
/>

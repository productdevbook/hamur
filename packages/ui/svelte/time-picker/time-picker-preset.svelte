<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerPresetProps } from '@hamur/ui-svelte/time-picker'
  import { datePickerPresetClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: TimePickerPresetProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<TimePickerPrimitive.Preset
  bind:ref
  data-slot="time-picker-preset"
  class={cn(buttonVariants({ variant, size }), datePickerPresetClassName, className)}
  {...restProps}
/>

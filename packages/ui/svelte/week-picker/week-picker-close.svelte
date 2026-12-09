<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerCloseProps,
  } from '@hamur/ui-svelte/week-picker'
  import { cn } from '../../styles/utils.ts'
  import { weekPickerCloseClassName } from '../../styles/week-picker.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekPickerCloseProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Close
  bind:ref
  data-slot="week-picker-close"
  class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), weekPickerCloseClassName, className)}
  {...restProps}
/>

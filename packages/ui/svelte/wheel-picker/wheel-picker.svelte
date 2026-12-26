<script lang="ts">
  import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-svelte/wheel-picker'
  import type { WheelPickerRootProps } from '@hamur/ui-svelte/wheel-picker'
  import { wheelPickerClassName } from '../../styles/wheel-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: WheelPickerRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<WheelPickerPrimitive.Root
  bind:ref
  data-slot="wheel-picker"
  class={cn(wheelPickerClassName, className)}
  {...restProps}
/>

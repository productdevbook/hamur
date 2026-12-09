<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Radio as RadioPrimitive, type RadioRootProps } from '@hamur/ui-svelte/radio'
  import {
    radioGroupIndicatorClassName,
    radioGroupIndicatorDotClassName,
    radioGroupItemClassName,
  } from '../../styles/radio-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: RadioRootProps & { class?: ClassValue } = $props()
</script>

<RadioPrimitive.Root
  bind:ref
  data-slot="radio-group-item"
  class={cn(radioGroupItemClassName, className)}
  {...restProps}
>
  <RadioPrimitive.Indicator data-slot="radio-group-indicator" class={radioGroupIndicatorClassName}>
    <span class={radioGroupIndicatorDotClassName}></span>
  </RadioPrimitive.Indicator>
</RadioPrimitive.Root>

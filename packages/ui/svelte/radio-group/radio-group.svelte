<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    RadioGroup as RadioGroupPrimitive,
    type RadioGroupProps,
  } from '@hamur/ui-svelte/radio-group'
  import { radioGroupClassName } from '../../styles/radio-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: RadioGroupProps & { class?: ClassValue } = $props()
</script>

<RadioGroupPrimitive
  bind:ref
  data-slot="radio-group"
  class={cn(radioGroupClassName, className)}
  {...restProps}
/>

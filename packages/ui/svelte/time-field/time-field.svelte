<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TimeField as TimeFieldPrimitive,
    type TimeFieldRootProps,
  } from '@hamur/ui-svelte/time-field'
  import { timeFieldClassName } from '../../styles/time-field.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimeFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimeFieldPrimitive.Root
  bind:ref
  data-slot="time-field"
  class={cn(timeFieldClassName, className)}
  {...restProps}
/>

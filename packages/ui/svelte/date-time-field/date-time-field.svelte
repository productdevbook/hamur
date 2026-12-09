<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DateTimeField as DateTimeFieldPrimitive,
    type DateTimeFieldRootProps,
  } from '@hamur/ui-svelte/date-time-field'
  import { dateTimeFieldClassName } from '../../styles/date-time-field.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateTimeFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<DateTimeFieldPrimitive.Root
  bind:ref
  data-slot="date-time-field"
  class={cn(dateTimeFieldClassName, className)}
  {...restProps}
/>

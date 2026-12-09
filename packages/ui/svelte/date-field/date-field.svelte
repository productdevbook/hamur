<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DateField as DateFieldPrimitive,
    type DateFieldRootProps,
  } from '@hamur/ui-svelte/date-field'
  import { dateFieldClassName } from '../../styles/date-field.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<DateFieldPrimitive.Root
  bind:ref
  data-slot="date-field"
  class={cn(dateFieldClassName, className)}
  {...restProps}
/>

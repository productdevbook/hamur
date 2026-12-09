<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MonthField as MonthFieldPrimitive,
    type MonthFieldRootProps,
  } from '@hamur/ui-svelte/month-field'
  import { monthFieldClassName } from '../../styles/month-field.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<MonthFieldPrimitive.Root
  bind:ref
  data-slot="month-field"
  class={cn(monthFieldClassName, className)}
  {...restProps}
/>

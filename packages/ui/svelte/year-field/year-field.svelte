<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    YearField as YearFieldPrimitive,
    type YearFieldRootProps,
  } from '@hamur/ui-svelte/year-field'
  import { yearFieldClassName } from '../../styles/year-field.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<YearFieldPrimitive.Root
  bind:ref
  data-slot="year-field"
  class={cn(yearFieldClassName, className)}
  {...restProps}
/>

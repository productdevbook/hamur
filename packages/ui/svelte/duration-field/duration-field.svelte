<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DurationField as DurationFieldPrimitive,
    type DurationFieldRootProps,
  } from '@hamur/ui-svelte/duration-field'
  import { durationFieldClassName } from '../../styles/duration-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DurationFieldRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<DurationFieldPrimitive.Root
  bind:ref
  data-slot="duration-field"
  class={cn(durationFieldClassName, className)}
  {...restProps}
/>

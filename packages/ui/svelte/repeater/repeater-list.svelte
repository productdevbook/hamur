<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterListProps } from '@hamur/ui-svelte/repeater'
  import { repeaterListClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: RepeaterListProps & {
    ref?: HTMLElementTagNameMap['ul'] | null
    class?: ClassValue
  } = $props()
</script>

<RepeaterPrimitive.List
  bind:ref
  data-slot="repeater-list"
  class={cn(repeaterListClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterItemProps } from '@hamur/ui-svelte/repeater'
  import { repeaterItemClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: RepeaterItemProps & {
    ref?: HTMLElementTagNameMap['li'] | null
    class?: ClassValue
  } = $props()
</script>

<RepeaterPrimitive.Item
  bind:ref
  data-slot="repeater-item"
  class={cn(repeaterItemClassName, className)}
  {...restProps}
/>

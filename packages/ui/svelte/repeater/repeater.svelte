<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterRootProps } from '@hamur/ui-svelte/repeater'
  import { repeaterClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: RepeaterRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<RepeaterPrimitive.Root
  bind:ref
  data-slot="repeater"
  class={cn(repeaterClassName, className)}
  {...restProps}
/>

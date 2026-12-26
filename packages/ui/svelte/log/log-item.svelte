<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Log as LogPrimitive, type LogItemProps } from '@hamur/ui-svelte/log'
  import { logItemClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LogItemProps & {
    class?: ClassValue
  } = $props()
</script>

<LogPrimitive.Item
  bind:ref
  data-slot="log-item"
  class={cn(logItemClassName, className)}
  {...restProps}
/>

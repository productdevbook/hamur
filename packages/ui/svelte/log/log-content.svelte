<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Log as LogPrimitive, type LogContentProps } from '@hamur/ui-svelte/log'
  import { logContentClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LogContentProps & {
    class?: ClassValue
  } = $props()
</script>

<LogPrimitive.Content
  bind:ref
  data-slot="log-content"
  class={cn(logContentClassName, className)}
  {...restProps}
/>

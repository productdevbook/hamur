<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Log as LogPrimitive, type LogViewportProps } from '@hamur/ui-svelte/log'
  import { logViewportClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LogViewportProps & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<LogPrimitive.Viewport
  bind:ref
  data-slot="log-viewport"
  class={cn(logViewportClassName, className)}
  {...restProps}
/>

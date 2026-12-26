<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Log as LogPrimitive, type LogStatusProps } from '@hamur/ui-svelte/log'
  import { logStatusClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LogStatusProps & {
    class?: ClassValue
  } = $props()
</script>

<LogPrimitive.Status
  bind:ref
  data-slot="log-status"
  class={cn(logStatusClassName, className)}
  {...restProps}
/>

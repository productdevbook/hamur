<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Log as LogPrimitive, type LogRootProps } from '@hamur/ui-svelte/log'
  import { logClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: LogRootProps & {
    class?: ClassValue
  } = $props()
</script>

<LogPrimitive.Root
  bind:ref
  data-slot="log"
  class={cn(logClassName, className)}
  {...restProps}
/>

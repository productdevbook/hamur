<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerRootProps } from '@hamur/ui-svelte/timer'
  import { timerClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerRootProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.Root
  bind:ref
  data-slot="timer"
  class={cn(timerClassName, className)}
  {...restProps}
/>

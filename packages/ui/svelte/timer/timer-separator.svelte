<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerSeparatorProps } from '@hamur/ui-svelte/timer'
  import { timerSeparatorClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerSeparatorProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.Separator
  bind:ref
  data-slot="timer-separator"
  class={cn(timerSeparatorClassName, className)}
  {...restProps}
/>

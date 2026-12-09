<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerSegmentProps } from '@hamur/ui-svelte/timer'
  import { timerSegmentClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerSegmentProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.Segment
  bind:ref
  data-slot="timer-segment"
  class={cn(timerSegmentClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerSegmentLabelProps } from '@hamur/ui-svelte/timer'
  import { timerSegmentLabelClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerSegmentLabelProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.SegmentLabel
  bind:ref
  data-slot="timer-segment-label"
  class={cn(timerSegmentLabelClassName, className)}
  {...restProps}
/>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerLabelProps } from '@hamur/ui-svelte/timer'
  import { timerLabelClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerLabelProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.Label
  bind:ref
  data-slot="timer-label"
  class={cn(timerLabelClassName, className)}
  {...restProps}
/>

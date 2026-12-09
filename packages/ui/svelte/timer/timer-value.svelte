<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Timer as TimerPrimitive, type TimerValueProps } from '@hamur/ui-svelte/timer'
  import { timerValueClassName } from '../../styles/timer.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimerValueProps & { class?: ClassValue } = $props()
</script>

<TimerPrimitive.Value
  bind:ref
  data-slot="timer-value"
  class={cn(timerValueClassName, className)}
  {...restProps}
/>

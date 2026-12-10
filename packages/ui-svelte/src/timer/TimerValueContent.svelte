<script lang="ts">
  import { getTimerValueText } from '@hamur/ui-dom/timer'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import TimerValueDrawn from './parts/TimerValueDrawn.svelte'
  import TimerValueSpoken from './parts/TimerValueSpoken.svelte'
  import type { TimerValueProps } from './types'

  let { children }: Pick<TimerValueProps, 'children'> = $props()
  const instance = useInstance('timer')!
  const outside = useSelect(instance, (_, options) => options.outside === true)
  const spoken = useSelect(instance, (state, options) => getTimerValueText(state, options).spoken)
  const formatted = useSelect(
    instance,
    (state, options) => getTimerValueText(state, options).formatted,
  )
  const time = useSelect(instance, (state, options) => getTimerValueText(state, options).time)
</script>

{#if !outside.value}<TimerValueSpoken>{spoken.value}</TimerValueSpoken><TimerValueDrawn
    >{#if children}{@render children(formatted.value, time.value)}{:else}{formatted.value}{/if}</TimerValueDrawn
  >{/if}

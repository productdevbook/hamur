<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import { getTimerSegmentLabelText } from '@hamur/ui-dom/timer'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import { partPropsKey } from './timerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('timer')!
  const own = getContext<() => { unit: any; unitDisplay?: any }>(partPropsKey)
  const text = useSelect(instance, (state, options) =>
    getTimerSegmentLabelText(state, options, own().unit, own().unitDisplay),
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}

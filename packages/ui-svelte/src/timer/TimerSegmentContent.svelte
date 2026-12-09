<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import { getTimerSegmentText } from '@hamur/ui-dom/timer'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import { partPropsKey } from './timerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('timer')!
  const own = getContext<() => { unit: any }>(partPropsKey)
  const text = useSelect(instance, (state, options) =>
    getTimerSegmentText(state, options, own().unit),
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}

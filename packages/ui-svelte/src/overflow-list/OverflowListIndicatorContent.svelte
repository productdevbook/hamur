<script lang="ts">
  import { getContext } from 'svelte'
  import { getOverflowListIndicatorState } from '@hamur/ui-dom/overflow-list'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import { alwaysVisibleKey } from './overflowListParts.svelte'
  import type { OverflowListIndicatorProps } from './types'

  let { children }: Pick<OverflowListIndicatorProps, 'children'> = $props()
  const instance = useInstance('overflowList')!
  const alwaysVisible = getContext<() => boolean | undefined>(alwaysVisibleKey)
  const hiddenCount = useSelect(
    instance,
    (state, options) => getOverflowListIndicatorState(state, options, alwaysVisible()).hiddenCount,
  )
  const label = useSelect(
    instance,
    (state, options) => getOverflowListIndicatorState(state, options, alwaysVisible()).label,
  )
</script>

{@render children?.({ hiddenCount: hiddenCount.value, label: label.value })}

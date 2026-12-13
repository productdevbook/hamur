<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getLightboxLabels, getLightboxPositionText } from '@hamur/ui-core'
  import type { LightboxItem, LightboxLabels } from '@hamur/ui-core'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { LightboxValueState } from './types'

  let { children }: { children?: Snippet<[state: LightboxValueState]> | undefined } = $props()
  const instance = useInstance('dialog')!
  const model = useSelect(
    instance,
    (
      state: { value: number },
      options: { items: readonly LightboxItem[]; labels?: Partial<LightboxLabels> },
    ) => {
      const count = options.items.length
      const value = Math.min(Math.max(0, Math.trunc(state.value) || 0), Math.max(0, count - 1))
      return {
        value,
        count,
        text: getLightboxPositionText(getLightboxLabels(options.labels).value, value, count),
      }
    },
  )
  const state = $derived<LightboxValueState>({ value: model.value.value, count: model.value.count })
</script>

{#if children}{@render children(state)}{:else}{model.value.text}{/if}

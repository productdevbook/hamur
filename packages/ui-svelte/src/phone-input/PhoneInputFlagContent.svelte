<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import { useOptionItem } from '../internals/options.svelte'
  import type { PhoneInputFlagState } from './types'

  let { children }: { children?: Snippet<[PhoneInputFlagState]> | undefined } = $props()
  const item = useOptionItem()
  const state = usePartState<PhoneInputFlagState>(useInstance('combobox')!, 'flag', () => ({
    region: item ? (item.value as string) : undefined,
  }))
</script>

{#if children}{@render children(state.value)}{:else}{state.value.flag}{/if}

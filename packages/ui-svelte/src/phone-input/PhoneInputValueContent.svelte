<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import type { PhoneInputValueState } from './types'

  let {
    children,
    placeholder,
  }: { children?: Snippet<[string | null]> | undefined; placeholder?: string | undefined } =
    $props()
  const state = usePartState<PhoneInputValueState>(useInstance('combobox')!, 'value', () => ({
    placeholder,
  }))
</script>

{#if children}{@render children(state.value.country)}{:else}{state.value.name ?? placeholder ?? ''}{/if}

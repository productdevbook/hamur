<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import { useOptionItem } from '../internals/options.svelte'
  import { usePhoneInputPlacement } from './phoneInputParts.svelte'
  import type { PhoneInputCallingCodeState } from './types'

  let { children }: { children?: Snippet<[PhoneInputCallingCodeState]> | undefined } = $props()
  const item = useOptionItem()
  const placement = usePhoneInputPlacement()
  const state = usePartState<PhoneInputCallingCodeState & { text: string }>(
    useInstance('combobox')!,
    'callingCode',
    () => ({ region: item ? (item.value as string) : undefined, placement }),
  )
</script>

{#if children}{@render children(state.value)}{:else}{state.value.text}{/if}

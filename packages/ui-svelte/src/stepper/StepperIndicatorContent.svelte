<script lang="ts">
  import { getContext } from 'svelte'
  import type { Snippet } from 'svelte'
  import { getStepperItemInfo } from '@hamur/ui-dom/stepper'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import { itemKey } from './stepperParts.svelte'
  import type { StepperItemOwner } from './stepperParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const owner = getContext<StepperItemOwner>(itemKey)
  const index = useSelect(
    useInstance('stepper')!,
    (state, options) => getStepperItemInfo(state, options, owner.item).index,
  )
</script>

{#if children}{@render children()}{:else if index.value >= 0}{index.value + 1}{/if}

<script lang="ts">
  import { getContext } from 'svelte'
  import type { Snippet } from 'svelte'
  import { getStepperTitleStateText } from '@hamur/ui-dom/stepper'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import StepperTitleState from './parts/StepperTitleState.svelte'
  import { itemKey } from './stepperParts.svelte'
  import type { StepperItemOwner } from './stepperParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const owner = getContext<StepperItemOwner>(itemKey)
  const text = useSelect(useInstance('stepper')!, (state, options) =>
    getStepperTitleStateText(state, options, owner.item),
  )
</script>

{@render children?.()}{#if text.value}<StepperTitleState>{text.value}</StepperTitleState>{/if}

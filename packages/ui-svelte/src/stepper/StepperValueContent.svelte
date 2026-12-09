<script lang="ts">
  import { getStepperValueValues } from '@hamur/ui-dom/stepper'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { StepperValueProps } from './types'

  let { children }: Pick<StepperValueProps, 'children'> = $props()
  const instance = useInstance('stepper')!
  const values = useSelect(instance, (state, options) => getStepperValueValues(state, options).values)
  const text = useSelect(instance, (state, options) => getStepperValueValues(state, options).text)
</script>

{#if children}{@render children(values.value)}{:else}{text.value}{/if}

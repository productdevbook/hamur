<script lang="ts">
  import { getContext } from 'svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import StepperLink from './parts/StepperLink.svelte'
  import StepperTriggerButton from './parts/StepperTrigger.svelte'
  import { itemKey } from './stepperParts.svelte'
  import type { StepperTriggerProps } from './types'

  /**
   * Activates its step and is named by the step's Title: a button, a tab in `pattern="tabs"`, or
   * a link when the Root has `getStepHref`.
   * Renders a `<button>`, or an `<a>` with `getStepHref`.
   */
  let { ref = $bindable(null), ...props }: StepperTriggerProps = $props()
  const linkProps = $derived.by(() => {
    const { nativeButton: _native, focusableWhenDisabled: _focusable, ...others } = props
    return others
  })

  const inItem = getContext(itemKey) !== undefined
  const instance = useInstance('stepper')
  const link = instance
    ? useSelect(
        instance,
        (_, options) => inItem && options.pattern === 'list' && options.getStepHref !== undefined,
      )
    : undefined
</script>

{#if link?.value}
  <StepperLink bind:ref {...linkProps} />
{:else}
  <StepperTriggerButton bind:ref {...props} />
{/if}

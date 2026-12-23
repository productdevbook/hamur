<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
  import { getRepeaterInstructions } from '@hamur/ui-dom/repeater'
  import type { RepeaterOptions } from '@hamur/ui-dom/repeater'
  import Part from '../internals/Part.svelte'
  import { usePart, useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('repeater')!
  const instructionsText = useSelect(instance, (_, options) =>
    getRepeaterInstructions(options as RepeaterOptions),
  )
  const atMinText = useSelect(instance, (_, options) =>
    getRepeaterLimitText('atMin', getRepeaterLabels(options.labels), options),
  )
  const atMaxText = useSelect(instance, (_, options) =>
    getRepeaterLimitText('atMax', getRepeaterLabels(options.labels), options),
  )

  const instructions = usePart('repeater', 'instructions', () => ({}), () => ({ children: instructionsLabel }))
  const atMin = usePart('repeater', 'atMin', () => ({}), () => ({ children: atMinLabel }))
  const atMax = usePart('repeater', 'atMax', () => ({}), () => ({ children: atMaxLabel }))
  const status = usePart('repeater', 'status', () => ({}), () => ({}), { presence: false })
</script>

{#snippet instructionsLabel()}{instructionsText.value}{/snippet}
{#snippet atMinLabel()}{atMinText.value}{/snippet}
{#snippet atMaxLabel()}{atMaxText.value}{/snippet}

{@render children?.()}<Part part={instructions} tag="span" /><Part part={atMin} tag="span" /><Part part={atMax} tag="span" /><Part part={status} tag="div" />

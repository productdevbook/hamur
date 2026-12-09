<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getSignaturePadControlText } from '@hamur/ui-dom/signature-pad'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('signature-pad')!, getSignaturePadControlText)
  const part = usePart('signature-pad', 'stateText', () => ({}), () => ({ children: label }))
</script>

{#snippet label()}{text.value}{/snippet}

{@render children?.()}<Part {part} tag="span" />

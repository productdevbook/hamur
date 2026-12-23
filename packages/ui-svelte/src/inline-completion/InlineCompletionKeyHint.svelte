<script lang="ts">
  import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import {
    inlineCompletionKeyHintId,
    useInlineCompletionInstance,
  } from './inlineCompletionParts.svelte'

  let { uid }: { uid: string; instance?: unknown; options?: unknown; rest?: unknown } = $props()
  const hint = useSelect(useInlineCompletionInstance(), inlineCompletionKeyHint)
  const part = usePart(
    'inline-completion',
    'keyHint',
    () => ({}),
    () => ({ id: inlineCompletionKeyHintId(uid), children: text }),
  )
</script>

{#snippet text()}{hint.value}{/snippet}<Part {part} tag="span" />

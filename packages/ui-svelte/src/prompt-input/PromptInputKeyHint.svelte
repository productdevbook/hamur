<script lang="ts">
  import { promptInputKeyHint } from '@hamur/ui-dom/prompt-input'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import InlineCompletionKeyHint from '../inline-completion/InlineCompletionKeyHint.svelte'
  import { promptInputKeyHintId, usePromptInputInstance } from './promptInputParts.svelte'

  let { uid }: { uid: string; instance?: unknown; options?: unknown; rest?: unknown } = $props()
  const completion = useInstance('inline-completion')
  const hint = useSelect(usePromptInputInstance(), promptInputKeyHint)
  const part = usePart(
    'prompt-input',
    'keyHint',
    () => ({}),
    () => ({ id: promptInputKeyHintId(uid), children: text }),
  )
</script>

{#snippet text()}{hint.value}{/snippet}<Part {part} tag="span" />{#if completion}<InlineCompletionKeyHint {uid} />{/if}

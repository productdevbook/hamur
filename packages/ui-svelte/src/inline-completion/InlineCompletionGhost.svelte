<script lang="ts">
  import { usePart } from '../internals/primitive.svelte'
  import type { InlineCompletionGhostProps } from './types'

  let {
    ref = $bindable(null),
    ...rest
  }: InlineCompletionGhostProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const part = usePart('inline-completion', 'ghost', () => ({}), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

<!-- The component writes the content, so nothing is rendered into it. -->
{#if part.present && part.render}
  {@render part.render(part.props, part.state)}
{:else if part.present}
  <div {...part.props}></div>
{/if}

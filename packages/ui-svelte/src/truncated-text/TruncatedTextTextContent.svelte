<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getTruncatedTextRuns } from '@hamur/ui-dom/truncated-text'
  import type { TruncatedTextOptions, TruncatedTextRun } from '@hamur/ui-dom/truncated-text'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children, text }: { children?: Snippet | undefined; text?: string | undefined } = $props()
  const instance = useInstance('truncated-text')!
  const layout = useSelect(instance, (_, options) => `${options.truncate}:${options.endLength}`)
  const runs = $derived.by(() => {
    void layout.value
    return getTruncatedTextRuns(instance.options as TruncatedTextOptions, { text })
  })
</script>

{#snippet spans(list: readonly TruncatedTextRun[])}{#each list as run (run.name)}<span
      style={run.style}
      aria-hidden={run.hidden ? 'true' : undefined}
      >{#if typeof run.content === 'string'}{run.content}{:else}{@render spans(run.content)}{/if}</span
    >{/each}{/snippet}{#if runs}{@render spans(runs)}{:else if children}{@render children()}{:else}{text}{/if}

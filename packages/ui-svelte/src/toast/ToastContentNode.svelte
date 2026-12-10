<script lang="ts">
  import type { ToastContent } from './types'

  // Renders the title, description or action label of a toast: text, or a snippet.
  let { content }: { content: ToastContent } = $props()
</script>

{#if typeof content === 'function'}
  {@render content()}
{:else if content != null && content !== ''}
  {content}
{/if}

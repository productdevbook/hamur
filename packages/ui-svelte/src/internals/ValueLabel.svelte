<script lang="ts">
  import type { Snippet } from 'svelte'

  // A label of an item or a placeholder: text, or a snippet that renders it. Like a React node,
  // `null`, `undefined` and booleans render nothing.
  let { label }: { label: unknown } = $props()

  const snippet = $derived(typeof label === 'function' ? (label as Snippet) : undefined)
  const text = $derived(
    typeof label === 'string' || typeof label === 'number' || typeof label === 'bigint'
      ? String(label)
      : undefined,
  )
</script>

{#if snippet}{@render snippet()}{:else if text !== undefined}{text}{/if}

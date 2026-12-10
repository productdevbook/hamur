<script lang="ts">
  import { useCSPContext } from './csp.svelte'

  // An inline `<style>` element of a part: it carries the provider's `nonce` and is not rendered
  // when the provider sets `disableStyleElements`. A part that needs inline CSS renders this
  // instead of a bare `<style>`.
  let { css }: { css: string } = $props()

  const csp = useCSPContext()

  const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

  // The whole element is one `{@html}` block. A plain `<style>` in a template is raw text in
  // Svelte, so its content would not be bound; and an `{@html}` inside the element puts the
  // block's hydration markers (comments) in the style's raw text on the server, where hydration
  // cannot find them.
  const html = $derived(
    `<style${csp.nonce ? ` nonce="${escapeAttribute(csp.nonce)}"` : ''}>${css}</style>`,
  )
</script>

{#if !csp.disableStyleElements}
  {@html html}
{/if}

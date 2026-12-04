<script lang="ts">
  import type { Snippet } from "svelte"

  let {
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    children,
    ...rest
  }: {
    language?: string
    highlights?: number[]
    code?: string
    filename?: string
    children?: Snippet
    [attribute: string]: unknown
  } = $props()
</script>

<pre {...rest} data-filename={filename}>{@render children?.()}</pre>

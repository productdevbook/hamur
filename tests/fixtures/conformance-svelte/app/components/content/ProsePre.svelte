<script lang="ts">
  import type { Snippet } from "svelte"

  let {
    language,
    filename,
    highlights,
    children,
  }: { language?: string; filename?: string; highlights?: number[]; children?: Snippet } = $props()
</script>

<pre data-language={language} data-filename={filename} data-highlights={highlights?.join(",")}
  >{@render children?.()}</pre
>

<script lang="ts">
  import type { Snippet } from "svelte"

  let {
    language,
    filename,
    highlights,
    children,
    "data-hamur-edit": edit,
  }: {
    language?: string
    filename?: string
    highlights?: number[]
    children?: Snippet
    "data-hamur-edit"?: string
  } = $props()
</script>

<pre data-language={language} data-filename={filename} data-highlights={highlights?.join(",")} data-hamur-edit={edit}
  >{@render children?.()}</pre
>

<script lang="ts">
  import type { Snippet } from "svelte"

  let {
    language,
    filename,
    highlights,
    code,
    children,
    "data-hamur-edit": edit,
    ...rest
  }: {
    language?: string
    filename?: string
    highlights?: number[]
    code?: string
    children?: Snippet
    "data-hamur-edit"?: string
    [attribute: string]: unknown
  } = $props()
</script>

<pre
  {...rest}
  data-language={language}
  data-filename={filename}
  data-highlights={highlights?.join(",")}
  data-code={code}
  data-hamur-edit={edit}>{@render children?.()}</pre
>

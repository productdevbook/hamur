<script lang="ts">
  import type { Snippet } from "svelte"

  let { language, code, children }: { language?: string; code?: string; children?: Snippet } = $props()
</script>

<pre data-lang={language} data-code={code}>{@render children?.()}</pre>

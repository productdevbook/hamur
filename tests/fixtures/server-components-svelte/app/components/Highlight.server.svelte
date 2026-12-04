<script lang="ts">
  import { HEAVY } from "../heavy.ts"

  let { code, lang }: { code: string; lang?: string } = $props()
</script>

<pre data-lang={lang} data-heavy={HEAVY.length}><code>{code}</code></pre>

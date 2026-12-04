<script lang="ts">
  import { useCookie } from "../index.ts"

  const prefs = useCookie<{ theme: string }>("prefs")
  const missing = useCookie("missing", { default: () => ({ n: 0 }) })
</script>

<p>{prefs.value?.theme} {missing.value.n}</p>

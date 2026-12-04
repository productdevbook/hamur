<script lang="ts">
  import { useCookie, useRuntimeConfig } from "../index.ts"

  const theme = useCookie("theme", { decode: String })
  const config = useRuntimeConfig().public as { theme: { dark: boolean } }
</script>

<p>{theme.value} {String(config.theme.dark)}</p>

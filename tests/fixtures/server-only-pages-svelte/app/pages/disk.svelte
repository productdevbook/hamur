<script module lang="ts">
  export const meta = { serverOnly: true }
</script>

<script lang="ts">
  import { existsSync } from "node:fs"
  import "../side-effect.ts"

  const found = existsSync(".") ? "found" : "missing"
  const side = (globalThis as { hamurSideEffect?: string }).hamurSideEffect
</script>

<h1>Disk {found} {side}</h1>

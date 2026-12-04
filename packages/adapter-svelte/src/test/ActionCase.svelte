<script lang="ts">
  import type { Handler } from "hamur/adapter"
  import { useAction } from "../index.ts"

  let { fn, refresh }: { fn: Handler<string, string>; refresh?: boolean } = $props()
  const action = useAction(fn, { initial: "none", ...(refresh === undefined ? {} : { refresh }) })
  ;(globalThis as { __action?: unknown }).__action = action
</script>

<p>{action.state} {action.pending} {String(action.error)}</p>

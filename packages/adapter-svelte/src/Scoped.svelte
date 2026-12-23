<script lang="ts">
  import { getContext, setContext } from "svelte"
  import type { Snippet } from "svelte"
  import type { ErrorPageProps } from "hamur/app"
  import { ERROR_KEY, LEVEL_KEY } from "./contexts.ts"
  import type { Level } from "./contexts.ts"

  let { error, boundary, children }: { error: ErrorPageProps; boundary: string; children?: Snippet } = $props()
  setContext(ERROR_KEY, error)
  setContext<Level>(LEVEL_KEY, Object.create(getContext<Level>(LEVEL_KEY), { boundary: { value: boundary } }))
</script>

{@render children?.()}

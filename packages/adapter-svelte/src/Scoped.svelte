<script lang="ts">
  import { setContext } from "svelte"
  import type { Snippet } from "svelte"
  import type { ErrorPageProps } from "hamur/app"
  import { ERROR_KEY } from "./context.ts"

  let { error, children }: { error: ErrorPageProps; children?: Snippet } = $props()
  setContext(ERROR_KEY, error)
</script>

{@render children?.()}

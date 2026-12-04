<script lang="ts">
  import type { Handler } from "hamur/adapter"
  import { useAction } from "../index.ts"

  let { fn, instance }: { fn: Handler<string, string>; instance?: string } = $props()
  const action = useAction(fn, instance === undefined ? {} : { instance })
  const shown = $derived(
    JSON.stringify({
      state: action.state ?? null,
      failure: action.failure ? { status: action.failure.status, data: action.failure.data } : null,
      error: action.error?.message ?? null,
    }),
  )
</script>

<p>{shown}</p>

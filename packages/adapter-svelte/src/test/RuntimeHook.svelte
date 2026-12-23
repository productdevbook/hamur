<script lang="ts">
  import { setContext } from "svelte"
  import { onAppReady, useRuntimeHook } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { app, order, ready }: { app: any; order: string[]; ready: () => void } = $props()
  setContext(APP_KEY, createSource({ app }))
  useRuntimeHook("page:data", (ctx) => void order.push("data " + JSON.stringify(ctx.data.index?.post)))
  useRuntimeHook("page:finish", () => void order.push("finish"))
  onAppReady(ready)
  onAppReady(() => {
    throw new Error("boom")
  })
</script>

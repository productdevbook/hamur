<script lang="ts">
  import { setContext } from "svelte"
  import type { Handler } from "hamur/adapter"
  import { useAsyncData } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let {
    app,
    fn,
    input,
    seen = [],
    options,
  }: { app: unknown; fn: Handler<any, any>; input?: unknown; seen?: string[]; options?: object } = $props()
  setContext(APP_KEY, createSource({ app }))
  const result = useAsyncData(fn, input as never, options)
  $effect(() => {
    seen.push(`${result.status} ${result.data?.title}`)
  })
</script>

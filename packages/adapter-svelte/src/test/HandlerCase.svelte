<script lang="ts">
  import type { Snippet } from "svelte"
  import type { Handler } from "hamur/adapter"
  import { createUseAsyncData, useAsyncData, useAsyncDataEntry, useLazyAsyncData } from "../index.ts"

  let {
    fn,
    input,
    options,
    form = "plain",
    children,
  }: {
    fn: Handler<any, any>
    input?: unknown
    options?: object
    form?: "plain" | "lazy" | "factory"
    children?: Snippet
  } = $props()
  const useShort = createUseAsyncData({ default: () => ({ title: "wait" }) })
  const result =
    form === "lazy"
      ? useLazyAsyncData(fn, input as never, options)
      : form === "factory"
        ? useShort(fn, input as never, options)
        : useAsyncData(fn, input as never, options)
  const entry = useAsyncDataEntry(fn, (typeof input === "function" ? input() : input) as never)
</script>

<p>{JSON.stringify(result.data)} {result.status} {JSON.stringify(entry.data)}</p>{@render children?.()}

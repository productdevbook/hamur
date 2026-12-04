<script lang="ts">
  import { setContext } from "svelte"
  import { useAsyncData } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"
  import ReaderBlock from "./ReaderBlock.svelte"

  let { app, show, seen, calls }: { app: unknown; show: { value: boolean }; seen: string[]; calls: string[] } = $props()
  setContext(APP_KEY, createSource({ app }))
  const result = useAsyncData("reader", async () => {
    calls.push("reader")
    return 42
  })
</script>

{#if show.value}<ReaderBlock {result} {seen} />{/if}

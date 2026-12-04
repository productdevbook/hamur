<script lang="ts">
  import { setContext } from "svelte"
  import { useAsyncData } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { app, tick, track }: { app: unknown; tick: { value: number }; track: (name: string) => never } = $props()
  setContext(APP_KEY, createSource({ app }))
  const k = useAsyncData("c:k", async () => "k", { watch: [() => tick.value], getCachedData: track("k") })
  useAsyncData("c:j", async () => "j", { getCachedData: track("j") })
  export const refresh = () => k.refresh()
  export const execute = () => k.execute()
</script>

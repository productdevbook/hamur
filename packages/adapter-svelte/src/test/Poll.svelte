<script lang="ts">
  import { setContext } from "svelte"
  import { useOnline, usePoll } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { router, seen, first }: { router?: unknown; seen?: boolean[]; first?: boolean[] } = $props()
  if (router) setContext(APP_KEY, createSource({ router }))
  usePoll(1000, { keys: ["todos"] })
  const online = useOnline()
  first?.push(online.value)
  $effect(() => void seen?.push(online.value))
</script>

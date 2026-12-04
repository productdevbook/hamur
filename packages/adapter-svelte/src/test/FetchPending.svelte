<script lang="ts">
  import { useAsyncData } from "../index.ts"

  const idle = useAsyncData<number>("idle-k", async () => 1, { immediate: false })
  const failed = useAsyncData<number>("failed-k", async () => {
    throw new Error("no")
  })
</script>

<p>{idle.status}:{idle.pending}|{failed.status}:{failed.pending}</p>

<script lang="ts">
  import { useLazyAsyncData, useLazyFetch } from "../index.ts"

  const fetched = useLazyFetch<{ path: string }>("/api/a")
  const computed = useLazyAsyncData<number>("lazy-k", async () => 7)
</script>

<p>{fetched.data?.path}|{fetched.status}|{fetched.pending}|{computed.data}|{computed.pending}</p>

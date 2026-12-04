<script lang="ts">
  import { isHamurError } from "hamur/app"
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch("/api/k45")
  const line = $derived.by(() => {
    const failure = result.error as { status?: number; message?: string; data?: { reason?: string } } | undefined
    return failure
      ? `Err: ${failure.status} ${failure.message} | ${failure.data?.reason} | ${isHamurError(failure)}`
      : "Err: none"
  })
</script>

<main>
  <h1>Async 404</h1>
  <p>{line}</p>
</main>

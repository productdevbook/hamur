<script lang="ts">
  import { useRouter } from "@hamur/adapter-svelte"

  const router = useRouter()
</script>

<main>
  <h1>K65 search</h1>
  <input
    id="k65-q"
    oninput={(event) => void router.navigate(`/k65-search?q=${event.currentTarget.value}`, { replace: true })}
  />
</main>

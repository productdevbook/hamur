<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ big: string }>("/api/big")
</script>

<p>lazy-data: {result.data?.big ?? "none"}</p>

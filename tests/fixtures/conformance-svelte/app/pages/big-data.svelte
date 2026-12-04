<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ text: string }>()
</script>

<main>
  <h1>Big data</h1>
  <p>Big: {data.value.text.length} {data.value.text.slice(-3)}</p>
</main>

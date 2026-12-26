<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  let calls = 0
  let term = $state("a")
  let category = $state("all")
  const filters = $state({ page: 1 })
  const result = useAsyncData(
    () => category.trim() + ":" + term,
    async () => (typeof window === "undefined" ? "server" : term + ++calls),
    {
      watch: [
        () => term,
        () => {
          void filters.page
          return filters
        },
      ],
    },
  )
</script>

<main>
  <button onclick={() => (term = "b")}>Search again</button>
  <button onclick={() => filters.page++}>Refresh filters</button>
  <button onclick={() => (category = " all ")}>Pad category</button>
  <p>{result.data}</p>
</main>

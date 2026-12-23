<script lang="ts">
  import { useMatches } from "../index.ts"

  const matches = useMatches()
  const titles = $derived(matches.value.map((entry) => entry.data?.title).join(","))
  const params = $derived(
    matches.value
      .map((entry) =>
        Object.entries(entry.params)
          .map(([name, value]) => `${name}=${value}`)
          .join("&"),
      )
      .join(";"),
  )
</script>

<p>{titles}|{params}</p>

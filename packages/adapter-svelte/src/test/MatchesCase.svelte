<script lang="ts">
  import { useData, useMatches, useRouteData } from "../index.ts"

  const matches = useMatches()
  const other = useRouteData("other" as never)
  const nope = useRouteData("nope" as never)
  const child = useRouteData("child" as never)
  const own = useData()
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

<p
  >{titles}|{String(other.value)}|{String(nope.value)}|{(child.value as unknown as { title: string })
    .title}|{JSON.stringify(own.value)}|{params}</p
>

import { component$ } from "@qwik.dev/core"
import { Outlet, useData, useMatches, useRouteData } from "@hamur/adapter-qwik"

export default component$(() => {
  const matches = useMatches()
  const parent = useRouteData("matches" as never) as { value: { loads: number } | undefined }
  const child = useRouteData("matches-child" as never) as { value: unknown }
  const data = useData()
  return (
    <div>
      <header>Matches layout</header>
      <p>{`Titles: ${matches.value.map((match) => (match.data as { title?: string } | undefined)?.title).join("|")}`}</p>
      <p>{`Parent loads: ${parent.value?.loads ?? "none"}`}</p>
      <p>{`Child data: ${JSON.stringify(child.value ?? null)}`}</p>
      <p>{`Layout data: ${JSON.stringify(data.value)}`}</p>
      <Outlet />
    </div>
  )
})

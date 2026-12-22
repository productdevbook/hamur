import { component$, useComputed$ } from "@qwik.dev/core"
import { Outlet, useMatches } from "@hamur/adapter-qwik"

export default component$(() => {
  const matches = useMatches()
  const parent = useComputed$(() => matches.value.find((match) => match.name === "matches")?.data?.matches)
  const child = useComputed$(() => matches.value.find((match) => match.name === "matches-child")?.data?.matchesChild)
  return (
    <div>
      <header>Matches layout</header>
      <p>{`Titles: ${[parent.value, child.value].flatMap((data) => data?.title ?? []).join("|")}`}</p>
      <p>{`Parent loads: ${parent.value?.loads ?? "none"}`}</p>
      <p>{`Child data: ${JSON.stringify(child.value ?? null)}`}</p>
      <Outlet />
    </div>
  )
})

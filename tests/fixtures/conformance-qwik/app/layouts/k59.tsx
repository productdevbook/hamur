import { component$ } from "@qwik.dev/core"
import { Outlet, useData, useRouteData } from "@hamur/adapter-qwik"

export default component$(() => {
  const layout = useData<{ user: string; runs: number; at: number }>()
  const a = useRouteData("k59" as never) as { value: { runs: number } | undefined }
  const b = useRouteData("k59-child" as never) as { value: { runs: number } | undefined }
  return (
    <div>
      <header>K59 layout</header>
      <p>{`K59 user: ${layout.value?.user ?? "none"}`}</p>
      <p>{`K59 layout runs: ${layout.value?.runs ?? "none"}`}</p>
      <p>{`K59 layout at: ${layout.value?.at ?? "none"}`}</p>
      <p>{`K59 a runs: ${a.value?.runs ?? "none"}`}</p>
      <p>{`K59 b runs: ${b.value?.runs ?? "none"}`}</p>
      <Outlet />
    </div>
  )
})

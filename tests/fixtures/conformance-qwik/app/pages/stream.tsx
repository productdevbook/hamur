import { component$ } from "@qwik.dev/core"
import { Await, useData } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"
import K67Child from "../components/K67Child.tsx"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default component$(() => {
  const data = useData<{ child: Promise<string> }>()
  return (
    <main>
      <h1>K67 stream</h1>
      <Await value={data.value.child} fallback={<p id="k67-pending">K67 pending</p>}>
        <K67Child text={data.value.child} />
      </Await>
    </main>
  )
})

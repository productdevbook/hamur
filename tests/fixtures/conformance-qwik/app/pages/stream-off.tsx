import { component$ } from "@qwik.dev/core"
import { Await, useData } from "@hamur/adapter-qwik"
import K67Child from "../components/K67Child.tsx"

export default component$(() => {
  const data = useData<{ child: Promise<string> }>()
  return (
    <main>
      <h1>K67 stream off</h1>
      <Await value={data.value.child} fallback={<p id="k67-pending">K67 pending</p>}>
        <K67Child text={data.value.child} />
      </Await>
    </main>
  )
})

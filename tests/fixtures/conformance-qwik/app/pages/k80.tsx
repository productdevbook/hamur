import { component$ } from "@qwik.dev/core"
import { Link, useData } from "@hamur/adapter-qwik"
import k80ctx from "../middleware/k80ctx.ts"

export const meta = { middleware: [k80ctx] }

export default component$(() => {
  const data = useData<{ user: string; greeting: string; side: string }>()
  return (
    <main>
      <h1>K80</h1>
      <p>{`K80 user: ${data.value.user} · ${data.value.greeting} · set on ${data.value.side}`}</p>
      <p>
        <Link to="/k80?again=1">K80 again</Link>
      </p>
    </main>
  )
})

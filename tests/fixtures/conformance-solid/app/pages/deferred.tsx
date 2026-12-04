import { Await, useData } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function K68Deferred() {
  const data = useData<{ fast: number; slow: Promise<number> }>()
  return (
    <main>
      <h1>K68 deferred</h1>
      <p id="k68-fast">{`K68 fast: ${data().fast}`}</p>
      <Await resolve={data().slow} fallback={<p id="k68-waiting">K68 waiting</p>}>
        {(value) => <p id="k68-slow">{`K68 slow: ${value}`}</p>}
      </Await>
    </main>
  )
}

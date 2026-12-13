import { Island, useError } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "./islands/Counter"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function ErrorPage() {
  const error = useError()
  return (
    <main>
      <h1>{error?.status}</h1>
      <p>{error?.message}</p>
      <Island component={Counter} props={{ start: 0 }} on="visible" />
    </main>
  )
}

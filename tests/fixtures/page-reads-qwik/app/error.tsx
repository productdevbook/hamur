import { component$ } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"

export default component$((props: { error: ErrorPageProps }) => (
  <main>
    <h1>Error page</h1>
    <p>{props.error.status}</p>
  </main>
))

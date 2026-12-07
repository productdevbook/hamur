import { component$ } from "@qwik.dev/core"
import { HttpHeader, HttpStatusCode } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Status page</h1>
    <HttpStatusCode code={203} />
    <HttpHeader name="x-qwik-data" value="yes" />
  </main>
))

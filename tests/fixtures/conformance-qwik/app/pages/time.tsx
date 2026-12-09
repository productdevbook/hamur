import { component$ } from "@qwik.dev/core"
import { Time } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Time page</h1>
    <p>
      <Time datetime="2024-03-15T14:30:00Z" locale="en" timeZone="America/New_York" dateStyle="medium" id="abs" />
    </p>
    <p>
      <Time datetime="2020-01-01T00:00:00Z" locale="en" relative id="rel" />
    </p>
  </main>
))

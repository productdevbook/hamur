import { component$ } from "@qwik.dev/core"
import { Announcer, Link, transitionName } from "@hamur/adapter-qwik"
import { Status } from "#app/components/status.tsx"

export default component$(() => (
  <main>
    <h1 {...transitionName("title")}>Links page</h1>
    <Announcer />
    <p>
      <Link to="/slow" id="slow-link">
        Slow <Status />
      </Link>
    </p>
    <p>
      <Link to="https://example.com/" id="external-link" external>
        External
      </Link>
    </p>
    <p>
      <Link to="/about" id="masked-link" mask="/shown" viewTransition target="_blank">
        Masked
      </Link>
    </p>
  </main>
))

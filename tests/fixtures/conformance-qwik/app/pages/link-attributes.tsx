import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => {
  return (
    <main>
      <h1>Link attributes</h1>
      <Link
        to="/about"
        replace
        prefetchOn="visibility"
        viewTransition
        pendingClass="busy"
        prefetchedClass="ready"
        scroll={false}
        prefetchDelay={150}
        mask="/"
        unmaskOnReload={false}
      >
        Attributes probe
      </Link>
    </main>
  )
})

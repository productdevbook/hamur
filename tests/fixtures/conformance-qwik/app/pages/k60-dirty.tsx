import { $, component$ } from "@qwik.dev/core"
import { Link, useBlocker } from "@hamur/adapter-qwik"

export default component$(() => {
  const blocker = useBlocker(
    $(() => (document.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""),
  )
  return (
    <main>
      <h1>K60 dirty</h1>
      <form>
        <textarea name="k60-note" />
      </form>
      <p>
        <Link to="/about">K60 dirty leave</Link>
      </p>
      {blocker.state === "blocked" ? (
        <div role="dialog">
          <p>{`Unsaved changes. Leave for ${blocker.location?.path}?`}</p>
          <button type="button" onClick$={() => blocker.reset()}>
            Stay
          </button>
          <button type="button" onClick$={() => blocker.proceed()}>
            Leave
          </button>
        </div>
      ) : null}
    </main>
  )
})

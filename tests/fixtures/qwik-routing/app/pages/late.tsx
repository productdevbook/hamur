import { component$, useSignal } from "@qwik.dev/core"
import { Form, Link, LoadingIndicator, RouteAnnouncer } from "@hamur/adapter-qwik"

export default component$(() => {
  const shown = useSignal(false)
  const widgets = useSignal(false)
  return (
    <main>
      <h1>Late page</h1>
      <button type="button" id="show-late" onClick$={() => (shown.value = true)}>
        Show late
      </button>
      <button type="button" id="show-widgets" onClick$={() => (widgets.value = true)}>
        Show widgets
      </button>
      {widgets.value && (
        <>
          <LoadingIndicator color="#abcdef" />
          <RouteAnnouncer politeness="assertive" />
        </>
      )}
      {shown.value && (
        <>
          <Link to={{ name: "items-id", params: { id: "7" } }} id="late-link">
            Late link
          </Link>
          <Form id="late-form" action={{ name: "items-id", params: { id: "7" } }}>
            <button type="submit">Late form</button>
          </Form>
        </>
      )}
    </main>
  )
})

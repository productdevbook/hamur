import { component$ } from "@qwik.dev/core"
import { Form, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>Form page</h1>
      <p id="query">Query: {String(route.query.q ?? "none")}</p>
      <Form id="search-form" replace scroll={false} keepFocus viewTransition={{ types: ["slide"] }}>
        <input name="q" value="hamur" />
        <button type="submit">Search</button>
      </Form>
      <Form id="about-form" action="/about" class="plain">
        <button type="submit">To about</button>
      </Form>
    </main>
  )
})

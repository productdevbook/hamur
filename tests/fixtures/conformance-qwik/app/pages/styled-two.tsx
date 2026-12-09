import { component$ } from "@qwik.dev/core"
import { Link, useHead } from "@hamur/adapter-qwik"

export const meta = { layout: "styled" }

export default component$(() => {
  useHead({ title: "Styled two", meta: [{ name: "description", content: "Styled two page" }] })
  return (
    <main>
      <h1>Styled two</h1>
      <p>
        <Link to="/styled">Styled one</Link>
      </p>
    </main>
  )
})

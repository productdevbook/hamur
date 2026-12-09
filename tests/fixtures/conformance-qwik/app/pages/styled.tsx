import { component$ } from "@qwik.dev/core"
import { Link, useHead } from "@hamur/adapter-qwik"

export const meta = { layout: "styled" }

export default component$(() => {
  useHead({ title: "Styled one", meta: [{ name: "description", content: "Styled one page" }] })
  return (
    <main>
      <h1>Styled one</h1>
      <p>
        <Link to="/styled-two">Styled two</Link>
      </p>
    </main>
  )
})

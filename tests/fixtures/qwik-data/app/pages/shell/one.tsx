import { component$ } from "@qwik.dev/core"
import { Link, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ title: "One" })
  return (
    <div>
      <h2>Shell one</h2>
      <Link to="/shell/two" id="to-two">
        Go to two
      </Link>
    </div>
  )
})

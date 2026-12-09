import { component$ } from "@qwik.dev/core"
import { Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({
    style: [
      { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
      { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
    ],
  })
  return (
    <div>
      <header class="styled-keyed styled-plain">Styled layout</header>
      <Outlet />
    </div>
  )
})

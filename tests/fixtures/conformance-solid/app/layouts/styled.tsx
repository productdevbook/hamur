import { useHead } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"

export default function StyledLayout(props: { children?: JSX.Element }) {
  useHead({
    style: [
      { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
      { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
    ],
  })
  return (
    <div>
      <header class="styled-keyed styled-plain">Styled layout</header>
      {props.children}
    </div>
  )
}

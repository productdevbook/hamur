import { useHead } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function StyledLayout({ children }: { children?: ReactNode }) {
  useHead({
    style: [
      { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
      { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
    ],
  })
  return (
    <div>
      <header className="styled-keyed styled-plain">Styled layout</header>
      {children}
    </div>
  )
}

import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>
        <Link to="/">{"{{name}}"}</Link>
      </header>
      {children}
    </div>
  )
}

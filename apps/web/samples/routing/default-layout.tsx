import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  return (
    <>
      <header>
        <Link to="/">My app</Link>
      </header>
      <main>{children}</main>
    </>
  )
}

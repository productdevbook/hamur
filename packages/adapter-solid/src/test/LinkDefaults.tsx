import { Link, defineLink } from "../index.ts"

const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })

export default function LinkDefaults() {
  return (
    <>
      <Link to="/about">A</Link>
      <NavLink to="/about">B</NavLink>
      <NavLink to="/about" activeClass="own">
        C
      </NavLink>
      <Link to="https://x.dev">X</Link>
      <Link to="/a" pendingClass="mine">
        P
      </Link>
      <Link to="/t" prefetchOn="tap" prefetchDelay={0}>
        T
      </Link>
      <Link to="/h" prefetchOn={{ interaction: true, tap: true }} prefetchDelay={80}>
        H
      </Link>
    </>
  )
}

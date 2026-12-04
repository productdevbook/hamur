import type { PageMeta } from "hamur/app"
import { Link, Outlet, useData } from "@hamur/adapter-react"
import auth from "../middleware/auth.ts"

export const meta = { middleware: auth } satisfies PageMeta

export default function AppGroup() {
  const data = useData<{ loads: number }>()
  return (
    <section>
      <p>{`Group layout, loads: ${data?.loads}`}</p>
      <p>
        <Link to="/settings">Settings link</Link>
      </p>
      <p>
        <Link to="/profile">Profile link</Link>
      </p>
      <Outlet />
    </section>
  )
}

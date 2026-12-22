import type { PageMeta } from "hamur/app"
import { Link, Outlet, useData, read } from "@hamur/adapter-react"
import auth from "../middleware/auth.ts"
import { loadGroup } from "#server"

export const reads = { group: read(loadGroup) }

export const meta = { middleware: auth } satisfies PageMeta

export default function AppGroup() {
  const { group: data } = useData(reads)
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

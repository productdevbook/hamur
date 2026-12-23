import type { PageMeta } from "hamur/app"
import { Outlet, useData, read } from "@hamur/adapter-react"
import auth from "../middleware/auth.ts"
import { loadAdmin } from "#server"

export const reads = { admin: read(loadAdmin) }

export const meta = { middleware: auth } satisfies PageMeta

export default function Admin() {
  const { admin: data } = useData(reads)
  return (
    <section>
      <p>{`Admin wrapper, loads: ${data?.loads}`}</p>
      <Outlet />
    </section>
  )
}

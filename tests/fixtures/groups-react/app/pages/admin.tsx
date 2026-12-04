import type { PageMeta } from "hamur/app"
import { Outlet, useData } from "@hamur/adapter-react"
import auth from "../middleware/auth.ts"

export const meta = { middleware: auth } satisfies PageMeta

export default function Admin() {
  const data = useData<{ loads: number }>()
  return (
    <section>
      <p>{`Admin wrapper, loads: ${data?.loads}`}</p>
      <Outlet />
    </section>
  )
}

import { Outlet, useData } from "@hamur/adapter-solid"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: k78auth }

export default function K62Group() {
  const data = useData()
  return (
    <section>
      <p>K62 group layout</p>
      <p>{`K62 group data: ${JSON.stringify(data())}`}</p>
      <Outlet />
    </section>
  )
}

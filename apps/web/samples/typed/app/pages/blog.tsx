import { Outlet, read, useData } from "@hamur/adapter-react"
import { getBlog } from "#server"

export const reads = { blog: read(getBlog) }

export default function Blog() {
  const { blog } = useData(reads)
  return (
    <section>
      <p>{blog.section}</p>
      <Outlet />
    </section>
  )
}

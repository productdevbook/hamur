import { Link, param, read, useData, useHead } from "@hamur/adapter-react"
import { loadPath } from "#server"

export const reads = { page: read(loadPath, { path: param("...path?") }) }

export default function Page() {
  const { title } = useData(reads).page
  useHead({ title })
  return (
    <main>
      <h1>{title}</h1>
      <Link to="/about">About</Link>
    </main>
  )
}

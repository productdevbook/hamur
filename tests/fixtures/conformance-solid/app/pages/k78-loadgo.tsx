import { Link, useData, read } from "@hamur/adapter-solid"
import { k78Go } from "#server"

export const reads = { user: read(k78Go) }

export default function K78Loadgo() {
  const data = useData(reads)
  return (
    <main>
      <h1>K78 load redirect page</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
    </main>
  )
}

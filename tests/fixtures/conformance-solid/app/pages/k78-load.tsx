import { Link, useData, read } from "@hamur/adapter-solid"
import { k78Whoami } from "#server"

export const reads = { user: read(k78Whoami) }

export default function K78Load() {
  const data = useData(reads)
  return (
    <main>
      <h1>K78 load page</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
    </main>
  )
}

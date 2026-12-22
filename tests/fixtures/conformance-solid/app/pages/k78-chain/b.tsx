import { useData, read } from "@hamur/adapter-solid"
import { k78Row } from "#server"

export const reads = { k78Row: read(k78Row, { chain: "b" }) }

export default function K78ChainB() {
  const loaded = useData(reads)
  const data = () => loaded().k78Row
  return (
    <main>
      <h1>K78 chain b</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}

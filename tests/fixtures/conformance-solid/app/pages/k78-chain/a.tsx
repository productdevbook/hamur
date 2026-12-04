import { useData } from "@hamur/adapter-solid"

export default function K78ChainA() {
  const data = useData()
  return (
    <main>
      <h1>K78 chain a</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}

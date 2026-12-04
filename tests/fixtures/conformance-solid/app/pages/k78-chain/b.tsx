import { useData } from "@hamur/adapter-solid"

export default function K78ChainB() {
  const data = useData()
  return (
    <main>
      <h1>K78 chain b</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}

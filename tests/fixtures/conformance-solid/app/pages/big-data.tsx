import { useData } from "@hamur/adapter-solid"

export default function BigData() {
  const data = useData<{ text: string }>()
  return (
    <main>
      <h1>Big data</h1>
      <p>{`Big: ${data().text.length} ${data().text.slice(-3)}`}</p>
    </main>
  )
}
